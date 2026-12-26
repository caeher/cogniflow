import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { getDb, type Queryable } from "@/lib/db";
import { tokenInput, type AccountAction, type AccountState, type Preferences } from "./account-contracts";
import { RequestError } from "./errors";
import { takeRequest } from "./request-limit";

const SESSION_COOKIE = "cogniflow-session";
const LEGACY_COOKIE = "cogniflow-learner";
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const RESET_MS = 30 * 60_000;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const randomToken = () => randomBytes(32).toString("base64url");
const now = () => new Date().toISOString();

type AccountRow = {
  learner_id: string;
  name: string;
  email: string;
  password_hash: string;
  onboarded: number;
  language: Preferences["language"];
  show_reasons: number;
};
type Identity = { learnerId: string; state: AccountState };

function publicState(row: AccountRow): AccountState {
  return {
    account: { name: row.name, email: row.email, onboarded: row.onboarded === 1 },
    preferences: { language: row.language, showReasons: row.show_reasons === 1 },
  };
}

function derivePassword(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 32, { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

async function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await derivePassword(password, salt)).toString("hex")}`;
}

const getToken = async () => tokenInput.safeParse((await cookies()).get(SESSION_COOKIE)?.value);

export const getIdentity = cache(async (): Promise<Identity | null> => {
  const token = await getToken();
  if (!token.success) return null;
  const db = await getDb();
  const [row] = await db.query<AccountRow>(
    `SELECT a.* FROM accounts a JOIN account_sessions s ON s.learner_id = a.learner_id
     WHERE s.token_hash = $1 AND s.expires_at > $2`,
    [hash(token.data), now()],
  );
  return row ? { learnerId: row.learner_id, state: publicState(row) } : null;
});

export async function requireIdentity() {
  const identity = await getIdentity();
  if (!identity) throw new RequestError(401, "Inicia sesión para continuar.");
  return identity;
}

async function createAccountSession(tx: Queryable, learnerId: string, previousToken?: string) {
  const token = randomToken();
  await tx.query("DELETE FROM account_sessions WHERE token_hash = $1 OR (learner_id = $2 AND expires_at <= $3)", [
    previousToken ? hash(previousToken) : "",
    learnerId,
    now(),
  ]);
  await tx.query("INSERT INTO account_sessions (token_hash, learner_id, expires_at) VALUES ($1, $2, $3)", [
    hash(token),
    learnerId,
    new Date(Date.now() + SESSION_SECONDS * 1000).toISOString(),
  ]);
  return token;
}

async function setSessionCookie(token: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

/** Un registro puede reclamar el progreso antiguo si el navegador aún tiene la cookie original. */
export async function register({ email, name, password, language }: Extract<AccountAction, { action: "signup" }>) {
  const db = await getDb();
  if (!(await takeRequest(db, "signup", hash(email), 60 * 60_000, 5))) {
    throw new RequestError(429, "Demasiados intentos. Inténtalo más tarde.");
  }
  const jar = await cookies();
  const legacy = jar.get(LEGACY_COOKIE)?.value;
  const previousToken = await getToken();
  const digest = await passwordHash(password);
  const { row, token } = await db.transaction(async (tx) => {
    let learnerId = crypto.randomUUID();
    if (legacy && /^[0-9a-f-]{36}$/i.test(legacy)) {
      // Bloquea el estudiante para impedir que dos registros reclamen el mismo progreso.
      const [learner] = await tx.query<{ id: ReturnType<typeof crypto.randomUUID> }>(
        "UPDATE learners SET last_seen_at = $1 WHERE id = $2 RETURNING id", [now(), legacy],
      );
      if (learner) {
        const [claimed] = await tx.query("SELECT learner_id FROM accounts WHERE learner_id = $1", [learner.id]);
        if (!claimed) learnerId = learner.id;
      }
    }
    await tx.query(
      "INSERT INTO learners (id, created_at, last_seen_at) VALUES ($1, $2, $2) ON CONFLICT (id) DO NOTHING",
      [learnerId, now()],
    );
    const [row] = await tx.query<AccountRow>(
      `INSERT INTO accounts (learner_id, name, email, password_hash, language) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING RETURNING *`,
      [learnerId, name, email, digest, language ?? "es"],
    );
    if (!row) throw new RequestError(409, "Ya existe una cuenta con este correo.");
    return { row, token: await createAccountSession(tx, learnerId, previousToken.data) };
  });
  await setSessionCookie(token);
  if (legacy) jar.delete(LEGACY_COOKIE);
  return publicState(row);
}

export async function login({ email, password }: Extract<AccountAction, { action: "login" }>) {
  const db = await getDb();
  const invalid = () => new RequestError(401, "El correo o la contraseña no coinciden.");
  if (!(await takeRequest(db, "login", hash(email), 15 * 60_000, 10))) {
    throw new RequestError(429, "Demasiados intentos. Inténtalo en unos minutos.");
  }
  const [row] = await db.query<AccountRow>("SELECT * FROM accounts WHERE email = $1", [email]);
  const [salt, expected] = (row?.password_hash ?? `${"0".repeat(32)}:${"0".repeat(64)}`).split(":");
  const actual = await derivePassword(password, salt);
  if (!timingSafeEqual(actual, Buffer.from(expected, "hex")) || !row) throw invalid();

  const previousToken = await getToken();
  const token = await db.transaction(async (tx) => {
    // Comparte el bloqueo con el cambio de contraseña para evitar sesiones con credenciales caducadas.
    const [current] = await tx.query(
      "UPDATE accounts SET password_hash = password_hash WHERE learner_id = $1 AND password_hash = $2 RETURNING learner_id",
      [row.learner_id, row.password_hash],
    );
    if (!current) throw invalid();
    return createAccountSession(tx, row.learner_id, previousToken.data);
  });
  await setSessionCookie(token);
  return publicState(row);
}

export async function logout() {
  const token = await getToken();
  if (token.success) {
    const db = await getDb();
    await db.query("DELETE FROM account_sessions WHERE token_hash = $1", [hash(token.data)]);
  }
  (await cookies()).delete(SESSION_COOKIE);
}

export async function updateAccountPreferences(learnerId: string, changes: Partial<Preferences>) {
  const db = await getDb();
  const showReasons = changes.showReasons === undefined ? null : Number(changes.showReasons);
  const [row] = await db.query<AccountRow>(
    `UPDATE accounts SET language = COALESCE($2, language), show_reasons = COALESCE($3, show_reasons)
     WHERE learner_id = $1 RETURNING *`,
    [learnerId, changes.language ?? null, showReasons],
  );
  if (!row) throw new RequestError(401, "Inicia sesión para continuar.");
  return publicState(row);
}

export async function markOnboardingComplete(learnerId: string, sessionId: string) {
  const db = await getDb();
  const [row] = await db.query<AccountRow>(
    "UPDATE accounts SET onboarded = 1 WHERE learner_id = $1 AND onboarding_session_id = $2 RETURNING *",
    [learnerId, sessionId],
  );
  if (!row) throw new RequestError(404, "No encontramos la sesión de onboarding.");
  return publicState(row);
}

function recoveryEmailConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESET_EMAIL_FROM?.trim();
  const appUrl = process.env.APP_URL?.trim();
  return apiKey && from && appUrl ? { apiKey, from, appUrl } : null;
}

export function isPasswordRecoveryConfigured() {
  return recoveryEmailConfig() !== null;
}

function requireRecoveryEmailConfig() {
  const config = recoveryEmailConfig();
  if (!config) throw new RequestError(503, "La recuperación por correo no está disponible.");
  return config;
}

export async function requestRecovery(email: string) {
  const { apiKey, from, appUrl } = requireRecoveryEmailConfig();
  const db = await getDb();
  if (!(await takeRequest(db, "recover", hash(email), RESET_MS, 3))) return;
  const [row] = await db.query<{ learner_id: string; language: "es" | "en" }>("SELECT learner_id, language FROM accounts WHERE email = $1", [email]);
  if (!row) return;

  const token = randomToken();
  const tokenHash = hash(token);
  const url = new URL("/recover/reset", appUrl);
  url.hash = new URLSearchParams({ token }).toString();
  await db.transaction(async (tx) => {
    await tx.query("UPDATE accounts SET password_hash = password_hash WHERE learner_id = $1", [row.learner_id]);
    await tx.query("DELETE FROM password_resets WHERE learner_id = $1 AND expires_at <= $2", [row.learner_id, now()]);
    await tx.query("INSERT INTO password_resets (token_hash, learner_id, expires_at) VALUES ($1, $2, $3)", [
      tokenHash, row.learner_id, new Date(Date.now() + RESET_MS).toISOString(),
    ]);
  });
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [email],
        subject: row.language === "en" ? "Change your CogniFlow password" : "Cambia tu contraseña de CogniFlow",
        text: row.language === "en" ? `Open this link within 30 minutes to create a new password:\n\n${url.href}\n\nIf you did not request this, you can ignore this message.` : `Abre este enlace en los próximos 30 minutos para crear una contraseña nueva:\n\n${url.href}\n\nSi no hiciste esta solicitud, puedes ignorar el mensaje.`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Resend respondió ${response.status}`);
  } catch {
    await db.query("DELETE FROM password_resets WHERE token_hash = $1", [tokenHash]);
    // La respuesta pública es igual para todos los correos, incluso si falla el envío.
    console.error("No se pudo enviar el correo de recuperación de CogniFlow.");
  }
}

export async function resetPassword(token: string, password: string) {
  requireRecoveryEmailConfig();
  const db = await getDb();
  const tokenHash = hash(token);
  const invalid = () => new RequestError(400, "El enlace ya se usó o caducó. Solicita uno nuevo.");
  const [reset] = await db.query<{ learner_id: string }>(
    "SELECT learner_id FROM password_resets WHERE token_hash = $1 AND expires_at > $2", [tokenHash, now()],
  );
  if (!reset) throw invalid();
  const digest = await passwordHash(password);
  await db.transaction(async (tx) => {
    await tx.query("UPDATE accounts SET password_hash = $1 WHERE learner_id = $2", [digest, reset.learner_id]);
    const [consumed] = await tx.query(
      "DELETE FROM password_resets WHERE token_hash = $1 AND expires_at > $2 RETURNING token_hash", [tokenHash, now()],
    );
    if (!consumed) throw invalid();
    await tx.query("DELETE FROM password_resets WHERE learner_id = $1", [reset.learner_id]);
    await tx.query("DELETE FROM account_sessions WHERE learner_id = $1", [reset.learner_id]);
  });
}
