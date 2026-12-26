// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { GET as getAccount, POST as postAccount } from "@/app/api/learning/account/route";
import { POST as postEvent } from "@/app/api/learning/events/route";
import { GET as getProgress } from "@/app/api/learning/progress/route";
import { GET as readSession, POST as updateSession } from "@/app/api/learning/sessions/[id]/route";
import { POST as createSession } from "@/app/api/learning/sessions/route";
import { POST as postTurn } from "@/app/api/learning/turns/route";
import * as ai from "@/lib/ai/provider";
import { InvalidOutputError, type TutorProvider } from "@/lib/ai/provider";
import { readTurn } from "@/lib/client/http-client";
import { openDb, type Db } from "@/lib/db";
import { migrate } from "@/lib/db/migrations";
import { openPostgres } from "@/lib/db/postgres";
import { streamEvents } from "@/lib/learning/http";
import { getOnboardingDraft, getSessionHistory, listSessions, startTurn } from "@/lib/learning/orchestrator";
import { getIdentity } from "@/lib/learning/auth";
import { questions } from "@/lib/learning/questions";
import type { CreateSessionResult, EventResult } from "@/lib/learning/contracts";
import type { LearningSession, PaginatedProgress, Progress } from "@/lib/learning/types";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
}));

const shared = globalThis as typeof globalThis & { cogniflowDb?: Promise<Db> };
const folder = mkdtempSync(join(tmpdir(), "cogniflow-"));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const post = (body: unknown) =>
  new Request("http://localhost/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const uuid = () => crypto.randomUUID();
const answerTo = ({ options }: { options: { id: string; label: string }[] }) =>
  options.find(({ label }) => label === "Opción válida")!.id;
const password = "contraseña de prueba";

function assessment(question: string) {
  return {
    question,
    answerIndex: 1,
    options: [
      { label: "Primer distractor", feedback: "Considera el contraejemplo" },
      { label: "Opción válida", feedback: "Explicación privada de la opción correcta" },
      { label: "Segundo distractor", feedback: "Revísalo con otro caso" },
    ],
  };
}

function curriculum(goal: string) {
  const history = goal === "Historia medieval";
  return {
    goalConcept: "objetivo",
    introduction: `Esta ruta te ayudará a estudiar ${goal}.`,
    concepts: [
      { slug: "pendiente", title: history ? "Fuentes medievales" : "Números y operaciones", description: "Primer prerrequisito", requires: [] },
      { slug: "funciones", title: history ? "Sociedad feudal" : "Funciones", description: "Segundo prerrequisito", requires: ["pendiente"] },
      { slug: "objetivo", title: goal, description: "Objetivo de la sesión", requires: ["funciones"] },
    ],
    diagnostic: ["pendiente", "funciones", "objetivo"].map((concept, index) => ({
      ...assessment(`Diagnóstico ${index + 1} de ${goal}`), concept,
    })),
  };
}

async function signup(email = `${uuid()}@example.com`, name = "Ana") {
  expect((await postAccount(post({ action: "signup", email, name, password }))).status).toBe(200);
  return email;
}

async function start(goal = "Comprender el descenso del gradiente"): Promise<CreateSessionResult> {
  const response = await createSession(post({ goal, language: "es", minutes: 20 }));
  expect(response.status).toBe(200);
  return response.json();
}
const submit = (sessionId: string, activityId: string, optionId: string, eventId = uuid()) =>
  postEvent(post({ eventId, sessionId, activityId, action: "quiz.submit", payload: { optionId, hintUsed: false } }));
const turn = async (sessionId: string, turnId = uuid(), text?: string) =>
  readTurn(await postTurn(post({ sessionId, turnId, text })), () => undefined);
const load = async (id: string): Promise<LearningSession> =>
  (await readSession(new Request("http://localhost"), { params: Promise.resolve({ id }) })).json();
const progressRequest = (query = "") => getProgress(new Request(`http://localhost/api/learning/progress${query}`));
const progress = async (query?: string): Promise<PaginatedProgress> => (await progressRequest(query)).json();
const pendiente = ({ mastery }: { mastery?: Progress["mastery"] }) => mastery!.find(({ concept }) => concept.endsWith(":pendiente"))!;

let providerSpy: MockInstance<typeof ai.getProvider>;
let generation: ReturnType<typeof vi.fn<TutorProvider["generateCurriculum"]>>;
beforeEach(() => {
  jar.clear();
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  vi.stubEnv("LLM_API_KEY", "");
  vi.stubEnv("OPENAI_API_KEY", "");
  vi.stubEnv("OPENAI_REASONING_EFFORT", "");
  let lesson = 0;
  generation = vi.fn<TutorProvider["generateCurriculum"]>(async ({ goal }) => curriculum(goal));
  providerSpy = vi.spyOn(ai, "getProvider").mockReturnValue({
    generateCurriculum: generation,
    async *streamTurn(context) {
      yield { type: "text", delta: `Repasemos ${context.allowedConcept.title}` };
      if (context.task === "lesson") yield { type: "assessment", question: assessment(`Evaluación ${++lesson}`) };
    },
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** Usa PostgreSQL embebido, o el servidor de TEST_DATABASE_URL (debe ser una base vacía y desechable). */
async function postgresUrl(): Promise<{ url: string; stop: () => Promise<void> }> {
  if (process.env.TEST_DATABASE_URL) return { url: process.env.TEST_DATABASE_URL, stop: async () => undefined };
  const pglite = await PGlite.create();
  const server = new PGLiteSocketServer({ db: pglite, port: 0, maxConnections: 10 });
  const port = new Promise<number>((resolve) =>
    server.addEventListener("listening", (event) => resolve((event as CustomEvent<{ port: number }>).detail.port)),
  );
  await server.start();
  return {
    url: `postgres://postgres@127.0.0.1:${await port}/postgres?sslmode=disable`,
    stop: async () => {
      await server.stop();
      await pglite.close();
    },
  };
}

async function openTestDb(config: Parameters<typeof openDb>[0]) {
  if (!config.DATABASE_URL || process.env.TEST_DATABASE_URL) return openDb(config);
  // PGlite comparte la misma conexión entre sockets. El servidor real mantiene su pool habitual.
  const db = openPostgres(config.DATABASE_URL, 1);
  await migrate(db);
  return db;
}

describe.each(["sqlite", "postgres"] as const)("API de aprendizaje en %s", (kind) => {
  let config: { DATABASE_URL?: string; SQLITE_PATH?: string };
  let stop = async () => {};
  beforeAll(async () => {
    if (kind === "postgres") {
      const server = await postgresUrl();
      config = { DATABASE_URL: server.url };
      stop = server.stop;
    } else config = { SQLITE_PATH: join(folder, "nueva", "prueba.db") };
    shared.cogniflowDb = openTestDb(config);
    expect((await shared.cogniflowDb).kind).toBe(kind);
  }, 30_000);
  afterAll(async () => {
    await (await shared.cogniflowDb)?.close();
    shared.cogniflowDb = undefined;
    await stop();
  });
  beforeEach(async () => {
    await signup();
  });

  it("responde 400 ante JSON o campos inválidos", async () => {
    expect((await createSession(post("{"))).status).toBe(400);
    expect((await createSession(post({ goal: "" }))).status).toBe(400);
    expect((await postEvent(post({ eventId: uuid(), sessionId: uuid(), action: "mastery.set", payload: {} }))).status).toBe(400);
  });

  it("diagnostica los prerrequisitos cercanos sin revelar respuestas", async () => {
    const response = await createSession(post({ goal: "Descenso del gradiente", language: "es" }));
    const text = await response.text();
    const created = JSON.parse(text) as CreateSessionResult;
    expect(created.diagnostic.map(({ concept }) => concept)).toEqual(
      ["pendiente", "funciones", "objetivo"].map((slug) => `${created.sessionId}:${slug}`),
    );
    expect(text).not.toMatch(/answer|feedback|Explicación privada/);
    expect((await start("Entender las funciones")).diagnostic).toHaveLength(3);
    expect((await start("Números")).diagnostic).toHaveLength(3);
  });

  it("registra un intento una sola vez y lo conserva al recargar", async () => {
    const { sessionId, diagnostic } = await start();
    const [question] = diagnostic;
    const { id } = question;
    const eventId = uuid();
    const first: EventResult = await (await submit(sessionId, id, answerTo(question), eventId)).json();
    expect(first.feedback?.result).toBe("correct");
    expect(pendiente(first)).toMatchObject({ evidenceCount: 1, status: "practicing" });
    expect(pendiente(first).score).toBeCloseTo(0.65);

    // Mismo evento: mismo resultado. Otro evento sobre la misma actividad: feedback, pero sin puntuar.
    expect(await (await submit(sessionId, id, answerTo(question), eventId)).json()).toEqual(first);
    const again: EventResult = await (await submit(sessionId, id, answerTo(question))).json();
    expect(again.feedback?.message).toContain("no cambia tu dominio");

    // Reabrir la base equivale a reiniciar el servidor.
    await (await shared.cogniflowDb!).close();
    shared.cogniflowDb = openTestDb(config);
    expect(pendiente(await load(sessionId)).score).toBeCloseTo(0.65);
    expect((await progress()).evidence).toHaveLength(1);
  });

  it("no puntúa dos veces los envíos simultáneos", async () => {
    const { sessionId, diagnostic } = await start();
    const [question] = diagnostic;
    const { id } = question;
    const eventId = uuid();
    const responses = await Promise.all([
      ...Array.from({ length: 4 }, () => submit(sessionId, id, answerTo(question), eventId)),
      ...Array.from({ length: 4 }, () => submit(sessionId, id, answerTo(question))),
    ]);
    expect(responses.map(({ status }) => status)).toEqual(Array(8).fill(200));
    expect(pendiente(await progress())).toMatchObject({ evidenceCount: 1 });
    expect(pendiente(await progress()).score).toBeCloseTo(0.65);
  });

  it("pagina sesiones y respuestas antiguas con un orden estable y sin mezclar cuentas", async () => {
    const { learnerId } = (await getIdentity())!;
    const ownCookies = new Map(jar);
    jar.clear();
    await signup();
    const otherId = (await getIdentity())!.learnerId;
    jar.clear();
    for (const [key, value] of ownCookies) jar.set(key, value);

    const db = await shared.cogniflowDb!;
    const date = "2026-12-25T10:00:00.000Z";
    const ids = Array.from({ length: 22 }, uuid).sort().reverse();
    const otherSession = uuid();
    await db.transaction(async (tx) => {
      for (const id of [...ids, otherSession]) {
        const owner = id === otherSession ? otherId : learnerId;
        await tx.query(
          "INSERT INTO sessions (id, learner_id, goal, goal_concept, language, created_at) VALUES ($1, $2, 'Pendiente', 'pendiente', 'es', $3)",
          [id, owner, date],
        );
        await tx.query(
          "INSERT INTO activities (id, session_id, concept, type, question_id, created_at) VALUES ($1, $1, 'pendiente', 'quiz', 'pendiente-1', $2)",
          [id, date],
        );
        await tx.query(
          `INSERT INTO attempts (id, activity_id, learner_id, concept, question_id, option_id, result, created_at)
           VALUES ($1, $1, $2, 'pendiente', 'pendiente-1', 'a', 'correct', $3)`,
          [id, owner, date],
        );
      }
      await tx.query(
        "INSERT INTO mastery (learner_id, concept, score, evidence_count, last_reviewed_at) VALUES ($1, 'pendiente', 0.99, 1, $2)",
        [learnerId, date],
      );
    });

    const first = await progress("?respuestas=2&respuestas=1");
    const last = await progress("?respuestas=99");
    expect(first.evidencePage).toMatchObject({ page: 1, pageCount: 2, total: 22, offset: 0, end: 20 });
    expect(last.evidencePage).toMatchObject({ page: 2, pageCount: 2, total: 22, offset: 20, end: 22 });
    expect([...first.evidence, ...last.evidence].map(({ id }) => id)).toEqual(ids);
    expect(last.evidence[0].activity).toBe(questions.find(({ id }) => id === "pendiente-1")?.question);
    expect(last.mastery).toEqual(first.mastery);
    expect(last.mastery.find(({ concept }) => concept === "pendiente")).toMatchObject({ evidenceCount: 1, status: "practicing" });

    expect((await listSessions(learnerId)).map(({ id }) => id)).toEqual(ids.slice(0, 20));
    const history = await getSessionHistory(learnerId, 3, 10);
    expect(history.info).toMatchObject({ page: 3, total: 22, offset: 20, end: 22 });
    expect(history.sessions.map(({ id }) => id)).toEqual(ids.slice(20));
    expect(history.sessions[0].createdAt).toBe(date);
  });

  it("no expone ni modifica sesiones ajenas", async () => {
    const { sessionId, diagnostic } = await start();
    const read = () => readSession(new Request("http://localhost"), { params: Promise.resolve({ id: sessionId }) });
    for (const visitor of ["sin cookie", "otra persona"]) {
      jar.clear();
      if (visitor === "otra persona") await signup();
      const status = visitor === "otra persona" ? 404 : 401;
      expect((await read()).status).toBe(status);
      expect((await submit(sessionId, diagnostic[0].id, "a")).status).toBe(status);
      expect((await updateSession(post({ action: "diagnostic.skip" }), { params: Promise.resolve({ id: sessionId }) })).status).toBe(status);
      expect((await postTurn(post({ sessionId, turnId: uuid() }))).status).toBe(status);
    }
  });

  it("exige una sesión para crear datos y rechaza cambios desde otro origen", async () => {
    const crossSite = post({ action: "logout" });
    crossSite.headers.set("Origin", "https://ajeno.example");
    expect((await postAccount(crossSite)).status).toBe(403);
    jar.clear();
    expect((await createSession(post({ goal: "Derivadas", language: "es" }))).status).toBe(401);
    expect((await progressRequest()).status).toBe(401);
  });

  it("migra el progreso antiguo a la cuenta y lo conserva al volver a entrar", async () => {
    jar.clear();
    const legacy = uuid();
    const sessionId = uuid();
    const activityId = uuid();
    const now = new Date().toISOString();
    const db = await shared.cogniflowDb!;
    await db.query("INSERT INTO learners (id, created_at, last_seen_at) VALUES ($1, $2, $2)", [legacy, now]);
    await db.query(`INSERT INTO sessions (id, learner_id, goal, goal_concept, language, created_at)
      VALUES ($1, $2, 'Derivadas', 'derivadas', 'es', $3)`, [sessionId, legacy, now]);
    await db.query(`INSERT INTO activities (id, session_id, concept, type, question_id, created_at, diagnostic_position)
      VALUES ($1, $2, 'derivadas', 'quiz', 'derivadas-1', $3, 0)`, [activityId, sessionId, now]);
    jar.set("cogniflow-learner", legacy);
    const email = await signup();
    expect(jar.has("cogniflow-learner")).toBe(false);
    expect((await load(sessionId)).id).toBe(sessionId);
    const oldQuestion = questions.find(({ id }) => id === "derivadas-1")!;
    expect((await load(sessionId)).diagnostic).toMatchObject([{ id: activityId, question: oldQuestion.question }]);
    expect((await (await submit(sessionId, activityId, oldQuestion.answer)).json()).feedback.result).toBe("correct");
    expect((await postAccount(post({ action: "preferences", language: "en", showReasons: false }))).status).toBe(200);
    const oldToken = jar.get("cogniflow-session")!;
    await postAccount(post({ action: "logout" }));
    jar.set("cogniflow-session", oldToken);
    expect(await (await getAccount()).json()).toEqual({ state: null });
    expect((await postAccount(post({ action: "login", email, password: "contraseña incorrecta" }))).status).toBe(401);
    expect((await postAccount(post({ action: "login", email, password }))).status).toBe(200);
    expect((await load(sessionId)).id).toBe(sessionId);
    expect(await (await getAccount()).json()).toMatchObject({
      state: { account: { email }, preferences: { language: "en", showReasons: false } },
    });
    jar.clear();
    jar.set("cogniflow-learner", legacy);
    await signup();
    expect(await getIdentity()).not.toMatchObject({ learnerId: legacy });
  });

  it("reanuda el diagnóstico pendiente y completa el onboarding de la sesión propia", async () => {
    const input = { goal: "Derivadas", language: "es", minutes: 10, onboarding: { level: "basico" } };
    const { sessionId, diagnostic }: CreateSessionResult = await (await createSession(post(input))).json();
    const [question] = diagnostic;
    expect((await submit(sessionId, question.id, answerTo(question))).status).toBe(200);
    const { learnerId } = (await getIdentity())!;
    expect(await getOnboardingDraft(learnerId)).toMatchObject({ sessionId, level: "basico", diagnostic: diagnostic.slice(1) });
    expect(await (await createSession(post(input))).json()).toMatchObject({ sessionId, diagnostic: diagnostic.slice(1) });
    expect(generation).toHaveBeenCalledTimes(1);
    expect(generation.mock.calls[0][0]).toEqual({ goal: "Derivadas", language: "es", minutes: 10, declaredLevel: "basico" });
    expect((await updateSession(post({ action: "diagnostic.skip" }), { params: Promise.resolve({ id: sessionId }) })).status).toBe(200);
    expect(await getOnboardingDraft(learnerId)).toMatchObject({ sessionId, diagnostic: [] });
    expect((await postAccount(post({ action: "finishOnboarding", sessionId: uuid() }))).status).toBe(404);
    expect(await (await postAccount(post({ action: "finishOnboarding", sessionId }))).json()).toMatchObject({
      state: { account: { onboarded: true } },
    });
    expect(await getOnboardingDraft(learnerId)).toBeNull();
  });

  it("guarda el idioma al crear la cuenta y lo usa en el correo de recuperación", async () => {
    vi.stubEnv("APP_URL", "https://cogniflow.example");
    vi.stubEnv("RESET_EMAIL_FROM", "CogniFlow <cuentas@example.com>");
    vi.stubEnv("RESEND_API_KEY", "test");
    const send = vi.fn<typeof fetch>(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", send);
    const email = `${uuid()}@example.com`;
    const response = await postAccount(post({ action: "signup", email, name: "Ana", password, language: "en" }));
    expect((await response.json()).state.preferences.language).toBe("en");
    await postAccount(post({ action: "logout" }));
    expect((await postAccount(post({ action: "login", email, password }))).status).toBe(200);
    expect((await (await getAccount()).json()).state.preferences.language).toBe("en");
    expect((await postAccount(post({ action: "recover", email }))).status).toBe(200);
    expect(JSON.parse(String(send.mock.calls[0][1]?.body)).subject).toBe("Change your CogniFlow password");
  });

  it("permite crear una cuenta e iniciar sesión con la recuperación por correo deshabilitada", async () => {
    vi.stubEnv("APP_URL", "https://cogniflow.example");
    vi.stubEnv("RESET_EMAIL_FROM", "CogniFlow <cuentas@example.com>");
    vi.stubEnv("RESEND_API_KEY", " ");
    const send = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", send);
    const email = await signup();
    expect(await (await getAccount()).json()).toMatchObject({ state: { account: { email } } });
    await postAccount(post({ action: "logout" }));
    expect((await postAccount(post({ action: "login", email, password }))).status).toBe(200);

    const recover = await postAccount(post({ action: "recover", email }));
    const reset = await postAccount(post({ action: "reset", token: "a".repeat(43), password }));
    expect(recover.status).toBe(503);
    expect(reset.status).toBe(503);
    expect(send).not.toHaveBeenCalled();
  });

  it("envía un enlace de un solo uso y revoca sesiones al cambiar la contraseña", async () => {
    vi.stubEnv("APP_URL", "https://cogniflow.example");
    vi.stubEnv("RESET_EMAIL_FROM", "CogniFlow <cuentas@example.com>");
    vi.stubEnv("RESEND_API_KEY", "test");
    const send = vi.fn<typeof fetch>(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", send);
    const { state } = await (await getAccount()).json();
    const { email } = state.account;
    const recover = (address: string) => postAccount(post({ action: "recover", email: address }));
    const found = await recover(email);
    const missing = await recover("no-registrado@example.com");
    expect(await found.json()).toEqual(await missing.json());
    expect(send).toHaveBeenCalledTimes(1);
    const mail = JSON.parse(String(send.mock.calls[0][1]?.body));
    const url = new URL(mail.text.match(/https:\/\/[^\s]+/)[0]);
    expect(url.origin + url.pathname).toBe("https://cogniflow.example/recover/reset");
    const token = new URLSearchParams(url.hash.slice(1)).get("token");
    const replacement = "contraseña nueva de prueba";
    const reset = () => postAccount(post({ action: "reset", token, password: replacement }));
    expect((await reset()).status).toBe(200);
    expect((await reset()).status).toBe(400);
    expect((await progressRequest()).status).toBe(401);
    expect((await postAccount(post({ action: "login", email, password }))).status).toBe(401);
    expect((await postAccount(post({ action: "login", email, password: replacement }))).status).toBe(200);
  });

  it("rechaza acciones que no corresponden a la actividad", async () => {
    const { sessionId, diagnostic } = await start();
    const reveal = { eventId: uuid(), sessionId, activityId: diagnostic[0].id, action: "flashcard.reveal", payload: {} };
    expect((await postEvent(post(reveal))).status).toBe(400);
    expect((await submit(sessionId, diagnostic[0].id, "z")).status).toBe(400);
    expect((await progress()).evidence).toHaveLength(0);
  });

  it("reutiliza turnos guardados y exige el proveedor para generar otros", async () => {
    const { sessionId } = await start();
    const [one, two] = await Promise.all([turn(sessionId, sessionId), turn(sessionId, sessionId)]);
    expect(two.message).toEqual(one.message);
    expect(one.message.origin).toBe("model");
    expect(one.message.presentation?.blocks.at(-1)?.type).toBe("quiz");
    expect(JSON.stringify(one)).not.toMatch(/"(answer|feedback)"/);
    const { messages } = await load(sessionId);
    expect(messages.map(({ role }) => role)).toEqual(["user", "assistant"]);
    expect(messages[1]).toEqual(one.message);

    const replyId = uuid();
    const reply = await turn(sessionId, replyId, "¿Por qué empiezo por aquí?");
    expect((await load(sessionId)).messages).toHaveLength(4);
    providerSpy.mockReturnValue(null);
    expect(await turn(sessionId, replyId)).toMatchObject({ message: reply.message });
    expect((await postTurn(post({ sessionId, turnId: uuid() }))).status).toBe(503);
    expect((await createSession(post({ goal: "Derivadas", language: "es" }))).status).toBe(503);
  });

  it("persiste una ruta y genera actividades para objetivos fuera del catálogo anterior", async () => {
    const { sessionId, diagnostic, introduction } = await start("Historia medieval");
    const loaded = await load(sessionId);
    expect(loaded.graph?.concepts.map(({ title }) => title)).toEqual(["Fuentes medievales", "Sociedad feudal", "Historia medieval"]);
    expect(introduction?.markdown).toContain("Historia medieval");
    expect(loaded.diagnostic).toEqual(diagnostic);
    expect((await turn(sessionId, sessionId)).message.text).toContain("Fuentes medievales");
    expect((await progress()).concepts).toEqual(loaded.graph?.concepts);
  });

  it("reintenta un grafo inválido y no guarda una sesión incompleta", async () => {
    const goal = "Tema por generar";
    const invalid = curriculum(goal);
    invalid.concepts[0].requires = ["objetivo"];
    generation.mockResolvedValue(invalid);
    const sessionId = uuid();
    const input = { sessionId, goal, language: "en", minutes: 40 };
    expect((await createSession(post(input))).status).toBe(502);
    expect(generation).toHaveBeenCalledTimes(2);
    expect((await readSession(new Request("http://localhost"), { params: Promise.resolve({ id: sessionId }) })).status).toBe(404);
    generation.mockResolvedValue(curriculum(goal));
    const response = await createSession(post(input));
    expect(response.status).toBe(200);
    const saved = await response.json();
    expect(await (await createSession(post(input))).json()).toEqual(saved);
    expect(generation).toHaveBeenCalledTimes(3);
  });

  it("avanza de concepto al acumular respuestas correctas", async () => {
    const { sessionId, plan } = await start();
    expect(plan?.nextConcept).toBe(`${sessionId}:pendiente`);
    let next = plan;
    for (let round = 0; round < 3; round++) {
      const quiz = (await turn(sessionId)).message.presentation!.blocks.at(-1)!;
      if (quiz.type !== "quiz") throw new Error("Falta la pregunta");
      next = ((await (await submit(sessionId, quiz.activityId!, answerTo(quiz))).json()) as EventResult).nextPlan;
    }
    expect(next?.nextConcept).toBe(`${sessionId}:funciones`);
    expect(next?.steps[0]).toEqual({ concept: `${sessionId}:pendiente`, status: "done" });
  });

  it("limita los turnos por minuto", async () => {
    const { sessionId } = await start();
    for (let count = 0; count < 12; count++) await turn(sessionId);
    expect((await postTurn(post({ sessionId, turnId: uuid() }))).status).toBe(429);
  }, 20_000);

  describe("con modelo", () => {
    const flashcard = { type: "flashcard" as const, front: "¿?", back: "Sí" };
    const run = async (provider: Pick<TutorProvider, "streamTurn">, text?: string) => {
      const { sessionId } = await start();
      const controller = new AbortController();
      const { learnerId } = (await getIdentity())!;
      const events = await startTurn(learnerId, { sessionId, turnId: uuid(), text }, controller.signal, provider);
      const partials: string[] = [];
      const result = await readTurn(streamEvents(events, controller), (partial) => partials.push(partial.text));
      return { sessionId, partials, result };
    };

    it("usa el esfuerzo configurado en el entorno en cada turno de OpenAI", async () => {
      providerSpy.mockRestore();
      vi.stubEnv("OPENAI_API_KEY", "test");
      vi.stubEnv("OPENAI_MODEL", "gpt-5.4-mini");
      const fetchOpenAI = vi.fn<typeof fetch>(async (_url, init) => {
        const body = JSON.parse(String(init?.body));
        const context = JSON.parse(body.input);
        const output = context.task ? {
          text: "Aprendamos con un ejemplo.", blocks: [flashcard],
          assessment: context.task === "lesson" ? assessment("Pregunta del turno") : null,
        } : curriculum(context.goal);
        return new Response([
          `data: ${JSON.stringify({ type: "response.output_text.delta", delta: JSON.stringify(output) })}\n\n`,
          'data: {"type":"response.completed"}\n\n',
        ].join(""), { headers: { "Content-Type": "text/event-stream" } });
      });
      vi.stubGlobal("fetch", fetchOpenAI);
      const { sessionId } = await start();
      const result = await turn(sessionId, sessionId);
      expect(fetchOpenAI).toHaveBeenCalledTimes(2);
      const requestBody = (index: number) => JSON.parse(String(fetchOpenAI.mock.calls[index][1]?.body));
      expect(requestBody(0)).not.toHaveProperty("reasoning");
      expect(requestBody(0).text.format.name).toBe("curriculum");
      expect(requestBody(1).text.format.name).toBe("tutor_turn");
      expect(result.message).toMatchObject({ text: "Aprendamos con un ejemplo.", origin: "model" });
      expect(result.message.presentation?.blocks.map(({ type }) => type)).toEqual(["flashcard", "quiz"]);
      expect((await load(sessionId)).messages.at(-1)).toEqual(result.message);

      vi.stubEnv("OPENAI_REASONING_EFFORT", " xhigh ");
      const reply = await turn(sessionId, uuid(), "¿Puedes usar otro ejemplo?");
      expect(requestBody(2)).toMatchObject({ reasoning: { effort: "xhigh" } });
      expect(requestBody(2).text.format.schema.properties.assessment.anyOf).toContainEqual({ type: "null" });
      expect(reply.message.presentation?.blocks.map(({ type }) => type)).toEqual(["flashcard"]);
      expect(requestBody(2).max_output_tokens).toBeGreaterThan(requestBody(1).max_output_tokens);
      expect(JSON.parse(requestBody(2).input)).not.toHaveProperty("reasoningEffort");

      vi.stubEnv("OPENAI_REASONING_EFFORT", "");
      await turn(sessionId, uuid(), "¿Puedes explicarlo otra vez?");
      expect(requestBody(3)).not.toHaveProperty("reasoning");
    });

    it.each([true, false])("conserva la lección de química con un segundo intento válido: %s", async (validReplacement) => {
      const goal = "Estequiometría del agua";
      const route = curriculum(goal);
      route.concepts[0].title = "Conservación de átomos";
      generation.mockResolvedValueOnce(route);
      const { sessionId } = await start(goal);
      providerSpy.mockRestore();
      vi.stubEnv("OPENAI_API_KEY", "test");
      const output = {
        text: String.raw`La reacción es $\ce{2H2 + O2 -> 2H2O}$.`,
        blocks: [{
          type: "chart", title: "Proporción molar", xLabel: "Sustancia", yLabel: "Cantidad (mol)",
          points: [{ label: "H₂", value: 2 }, { label: "O₂", value: 1 }, { label: "H₂O", value: 2 }],
        }],
        assessment: { ...assessment("Pregunta inválida"), answerIndex: 9 },
      };
      const question = "¿Cuántos átomos de oxígeno hay en 3 moléculas de CO₂?";
      const replacement = {
        question,
        answerIndex: validReplacement ? 1 : 9,
        options: [
          { label: "3", feedback: "Hay dos átomos de oxígeno por molécula." },
          { label: "6", feedback: "Tres moléculas por dos átomos de oxígeno dan seis." },
          { label: "9", feedback: "Ese conteo incluye también los átomos de carbono." },
        ],
      };
      const stream = (body: unknown) => new Response([
        `data: ${JSON.stringify({ type: "response.output_text.delta", delta: JSON.stringify(body) })}\n\n`,
        'data: {"type":"response.completed"}\n\n',
      ].join(""), { headers: { "Content-Type": "text/event-stream" } });
      const fetchOpenAI = vi.fn<typeof fetch>()
        .mockResolvedValueOnce(stream(output))
        .mockResolvedValueOnce(stream(replacement));
      vi.stubGlobal("fetch", fetchOpenAI);
      const partials: string[] = [];
      const result = await readTurn(await postTurn(post({ sessionId, turnId: sessionId })), ({ text }) => partials.push(text));

      expect(fetchOpenAI).toHaveBeenCalledTimes(2);
      const request = JSON.parse(String(fetchOpenAI.mock.calls[1][1]?.body));
      expect(request.text.format).toMatchObject({ name: "tutor_assessment", strict: true });
      expect(JSON.parse(request.input)).toMatchObject({ allowedConcept: { title: "Conservación de átomos" }, lessonText: output.text });
      expect(partials).toEqual([output.text, output.text]);
      expect(result.message).toMatchObject({ text: output.text, origin: "model" });
      const [chart, quiz] = result.message.presentation!.blocks;
      expect(chart).toEqual({
        type: "chart", title: "Proporción molar", xLabel: "Sustancia", yLabel: "Cantidad (mol)",
        labels: ["H₂", "O₂", "H₂O"], values: [2, 1, 2],
      });
      if (validReplacement) {
        expect(quiz).toMatchObject({ type: "quiz", question });
        if (quiz?.type !== "quiz") throw new Error("Falta el quiz de química");
        const selected = quiz.options.find(({ label }) => label === "6")!;
        expect((await (await submit(sessionId, quiz.activityId!, selected.id)).json()).feedback.result).toBe("correct");
      } else {
        expect(quiz).toBeUndefined();
      }
      expect(JSON.stringify(result)).not.toMatch(/answerIndex|feedback|Pregunta inválida/);
      expect((await load(sessionId)).messages.at(-1)).toEqual(result.message);
    });

    it("publica una práctica evaluable cuando se pide en el chat", async () => {
      const request = "Dame un ejercicio para practicar";
      const question = "¿Cuánto vale 2²?";
      const { result, sessionId } = await run({
        async *streamTurn(context) {
          expect(context).toMatchObject({ task: "reply", studentMessage: request });
          yield { type: "text", delta: "Elige una opción en el ejercicio." };
          yield { type: "assessment", question: assessment(question) };
        },
      }, request);
      expect(result.message.presentation?.blocks).toEqual([expect.objectContaining({ type: "quiz", question })]);
      expect(JSON.stringify(result)).not.toMatch(/answerIndex|feedback/);
      expect((await load(sessionId)).messages.at(-1)).toEqual(result.message);
    });

    it("transmite el texto, persiste bloques y publica solo la proyección de la pregunta generada", async () => {
      const { sessionId, partials, result } = await run({
        async *streamTurn(context) {
          expect(context).toMatchObject({ task: "lesson", allowedConcept: { title: "Números y operaciones" }, minutesAvailable: 20 });
          yield { type: "text", delta: "Hola" };
          yield { type: "text", delta: " mundo" };
          yield { type: "block", block: flashcard };
          yield { type: "assessment", question: assessment("Una evaluación nueva") };
        },
      });
      expect(partials).toEqual(["Hola", "Hola mundo", "Hola mundo"]);
      expect(result.message.origin).toBe("model");
      const [card, quiz] = result.message.presentation!.blocks;
      expect(quiz).toMatchObject({ type: "quiz", question: "Una evaluación nueva" });
      expect(JSON.stringify(result)).not.toMatch(/answer|feedback|Explicación privada/);
      if (quiz.type !== "quiz") throw new Error("Falta la pregunta");
      expect((await (await submit(sessionId, quiz.activityId!, answerTo(quiz))).json()).feedback).toEqual({
        result: "correct", message: "Explicación privada de la opción correcta",
      });
      if (card.type !== "flashcard") throw new Error("Falta la tarjeta");
      const reveal = { eventId: uuid(), sessionId, activityId: card.activityId, action: "flashcard.reveal", payload: {} };
      expect((await postEvent(post(reveal))).status).toBe(200);
      expect((await load(sessionId)).messages.at(-1)).toEqual(result.message);
    });

    it("reintenta una vez una salida inválida y no guarda el turno parcial", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      let calls = 0;
      const { sessionId } = await start();
      const controller = new AbortController();
      const { learnerId } = (await getIdentity())!;
      const events = await startTurn(learnerId, { sessionId, turnId: uuid(), text: "Hola" }, controller.signal, {
        async *streamTurn() {
          calls++;
          yield { type: "text", delta: "A medias" };
          throw new InvalidOutputError("json");
        },
      });
      await expect(readTurn(streamEvents(events, controller), () => undefined)).rejects.toThrow("No pudimos generar");
      expect(calls).toBe(2);
      expect((await load(sessionId)).messages.map(({ text }) => text)).toEqual(["Comprender el descenso del gradiente", "Hola"]);
    });

    it("descarta una respuesta cancelada y guarda el mensaje del estudiante", async () => {
      const { sessionId } = await start();
      const { learnerId } = (await getIdentity())!;
      const controller = new AbortController();
      const input = { sessionId, turnId: uuid(), text: "¿Cómo empiezo?" };
      const events = await startTurn(learnerId, input, controller.signal, {
        async *streamTurn() {
          yield { type: "text", delta: "A medias" };
        },
      });
      const reader = streamEvents(events, controller).body!.getReader();
      expect(new TextDecoder().decode((await reader.read()).value)).toContain("A medias");
      await reader.cancel();
      const { messages } = await load(sessionId);
      expect(messages.map(({ role, text }) => ({ role, text }))).toEqual([
        { role: "user", text: "Comprender el descenso del gradiente" },
        { role: "user", text: input.text },
      ]);
    });
  });
});

describe("configuración", () => {
  it("rechaza un DATABASE_URL que no es de PostgreSQL", async () => {
    await expect(openDb({ DATABASE_URL: "mysql://localhost/x" })).rejects.toThrow(/postgres:\/\//);
  });
  it("no pasa a SQLite si PostgreSQL no responde", async () => {
    await expect(openDb({ DATABASE_URL: "postgres://postgres@127.0.0.1:1/x" })).rejects.toThrow();
  });
});
