import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { RequestError } from "./errors";

/**
 * Identifica al estudiante con un UUID aleatorio en una cookie que JavaScript no puede leer.
 * Separa los datos de cada navegador, pero no es un inicio de sesión: la cuenta sigue siendo simulada.
 */
const COOKIE = "cogniflow-learner";

export async function getLearnerId(): Promise<string | null> {
  const id = z.uuid().safeParse((await cookies()).get(COOKIE)?.value);
  return id.success ? id.data : null;
}

/** Solo en Route Handlers: las páginas no pueden escribir cookies. */
export async function ensureLearnerId(): Promise<string> {
  const current = await getLearnerId();
  if (current) return current;
  const id = crypto.randomUUID();
  (await cookies()).set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return id;
}

/** Sin cookie no hay sesiones propias: la respuesta es la misma que para una sesión ajena. */
export async function requireLearnerId(): Promise<string> {
  const id = await getLearnerId();
  if (!id) throw new RequestError(404, "No encontrado");
  return id;
}
