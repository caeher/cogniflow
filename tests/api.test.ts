// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAccount, POST as postAccount } from "@/app/api/learning/account/route";
import { POST as postEvent } from "@/app/api/learning/events/route";
import { GET as getProgress } from "@/app/api/learning/progress/route";
import { GET as readSession } from "@/app/api/learning/sessions/[id]/route";
import { POST as createSession } from "@/app/api/learning/sessions/route";
import { POST as postTurn } from "@/app/api/learning/turns/route";
import { InvalidOutputError, type TutorProvider } from "@/lib/ai/provider";
import { readTurn } from "@/lib/client/http-client";
import { openDb, type Db } from "@/lib/db";
import { migrate } from "@/lib/db/migrations";
import { openPostgres } from "@/lib/db/postgres";
import { streamEvents } from "@/lib/learning/http";
import { createSession as createStoredSession, getOnboardingDraft, startTurn } from "@/lib/learning/orchestrator";
import { getIdentity } from "@/lib/learning/auth";
import { questions } from "@/lib/learning/questions";
import type { CreateSessionResult, EventResult } from "@/lib/learning/contracts";
import type { LearningSession, Progress } from "@/lib/learning/types";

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
const answerTo = (text: string) => questions.find(({ question }) => question === text)!.answer;
const password = "contraseña de prueba";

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
const progress = async (): Promise<Progress> => (await getProgress()).json();
const pendiente = ({ mastery }: { mastery?: Progress["mastery"] }) => mastery!.find(({ concept }) => concept === "pendiente")!;

beforeEach(() => {
  jar.clear();
  vi.stubEnv("LLM_API_KEY", "");
  vi.stubEnv("OPENAI_API_KEY", "");
  vi.stubEnv("OPENAI_REASONING_EFFORT", "");
});
afterEach(() => {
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
    expect((JSON.parse(text) as CreateSessionResult).diagnostic.map(({ concept }) => concept)).toEqual(["pendiente", "derivadas", "perdida"]);
    expect(text).not.toMatch(/answer|feedback/);
    expect((await start("Entender las funciones")).diagnostic).toHaveLength(3);
    expect((await start("Números")).diagnostic).toHaveLength(3);
  });

  it("registra un intento una sola vez y lo conserva al recargar", async () => {
    const { sessionId, diagnostic } = await start();
    const [{ id, question }] = diagnostic;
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
    const [{ id, question }] = diagnostic;
    const eventId = uuid();
    const responses = await Promise.all([
      ...Array.from({ length: 4 }, () => submit(sessionId, id, answerTo(question), eventId)),
      ...Array.from({ length: 4 }, () => submit(sessionId, id, answerTo(question))),
    ]);
    expect(responses.map(({ status }) => status)).toEqual(Array(8).fill(200));
    expect(pendiente(await progress())).toMatchObject({ evidenceCount: 1 });
    expect(pendiente(await progress()).score).toBeCloseTo(0.65);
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
      expect((await postTurn(post({ sessionId, turnId: uuid() }))).status).toBe(status);
    }
  });

  it("exige una sesión para crear datos y rechaza cambios desde otro origen", async () => {
    const crossSite = post({ action: "logout" });
    crossSite.headers.set("Origin", "https://ajeno.example");
    expect((await postAccount(crossSite)).status).toBe(403);
    jar.clear();
    expect((await createSession(post({ goal: "Derivadas", language: "es" }))).status).toBe(401);
    expect((await getProgress()).status).toBe(401);
  });

  it("migra el progreso antiguo a la cuenta y lo conserva al volver a entrar", async () => {
    jar.clear();
    const legacy = uuid();
    const { sessionId } = await createStoredSession(legacy, { goal: "Derivadas", language: "es" });
    jar.set("cogniflow-learner", legacy);
    const email = await signup();
    expect(jar.has("cogniflow-learner")).toBe(false);
    expect((await load(sessionId)).id).toBe(sessionId);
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
    expect((await submit(sessionId, question.id, answerTo(question.question))).status).toBe(200);
    const { learnerId } = (await getIdentity())!;
    expect(await getOnboardingDraft(learnerId)).toMatchObject({ sessionId, level: "basico", diagnostic: diagnostic.slice(1) });
    expect(await (await createSession(post(input))).json()).toMatchObject({ sessionId, diagnostic: diagnostic.slice(1) });
    expect((await postAccount(post({ action: "finishOnboarding", sessionId: uuid() }))).status).toBe(404);
    expect(await (await postAccount(post({ action: "finishOnboarding", sessionId }))).json()).toMatchObject({
      state: { account: { onboarded: true } },
    });
    expect(await getOnboardingDraft(learnerId)).toBeNull();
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
    expect((await getProgress()).status).toBe(401);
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

  it("sin modelo ofrece material preparado, lo marca y no repite un turno", async () => {
    const { sessionId } = await start();
    const [one, two] = await Promise.all([turn(sessionId, sessionId), turn(sessionId, sessionId)]);
    expect(two.message).toEqual(one.message);
    expect(one.message.origin).toBe("curated");
    expect(one.message.presentation?.blocks.at(-1)?.type).toBe("quiz");
    expect(JSON.stringify(one)).not.toMatch(/"(answer|feedback)"/);
    const { messages } = await load(sessionId);
    expect(messages.map(({ role }) => role)).toEqual(["user", "assistant"]);
    expect(messages[1]).toEqual(one.message);

    const reply = await turn(sessionId, uuid(), "¿Por qué empiezo por aquí?");
    expect(reply.message.text).toContain("no está configurado");
    expect((await load(sessionId)).messages).toHaveLength(4);
  });

  it("avisa si el objetivo no está en el catálogo", async () => {
    const { sessionId } = await start("Historia medieval");
    expect((await turn(sessionId, sessionId)).message.text).toContain("no coincide con ningún concepto");
  });

  it("avanza de concepto al acumular respuestas correctas", async () => {
    const { sessionId, plan } = await start();
    expect(plan?.nextConcept).toBe("numeros");
    let next = plan;
    for (let round = 0; round < 3; round++) {
      const quiz = (await turn(sessionId)).message.presentation!.blocks.at(-1)!;
      if (quiz.type !== "quiz") throw new Error("Falta la pregunta");
      next = ((await (await submit(sessionId, quiz.activityId!, answerTo(quiz.question))).json()) as EventResult).nextPlan;
    }
    expect(next?.nextConcept).toBe("funciones");
    expect(next?.steps[0]).toEqual({ concept: "numeros", status: "done" });
  });

  it("limita los turnos por minuto", async () => {
    const { sessionId } = await start();
    for (let count = 0; count < 12; count++) await turn(sessionId);
    expect((await postTurn(post({ sessionId, turnId: uuid() }))).status).toBe(429);
  }, 20_000);

  describe("con modelo", () => {
    const flashcard = { type: "flashcard" as const, front: "¿?", back: "Sí" };
    const run = async (provider: TutorProvider, text?: string) => {
      const { sessionId } = await start();
      const controller = new AbortController();
      const { learnerId } = (await getIdentity())!;
      const events = await startTurn(learnerId, { sessionId, turnId: uuid(), text }, controller.signal, provider);
      const partials: string[] = [];
      const result = await readTurn(streamEvents(events, controller), (partial) => partials.push(partial.text));
      return { sessionId, partials, result };
    };

    it("usa el esfuerzo configurado en el entorno en cada turno de OpenAI", async () => {
      vi.stubEnv("OPENAI_API_KEY", "test");
      vi.stubEnv("OPENAI_MODEL", "gpt-5.4-mini");
      const content = JSON.stringify({ text: "Aprendamos con un ejemplo.", blocks: [flashcard] });
      const fetchOpenAI = vi.fn<typeof fetch>(async () => new Response([
        `data: ${JSON.stringify({ type: "response.output_text.delta", delta: content })}\n\n`,
        'data: {"type":"response.completed"}\n\n',
      ].join(""), { headers: { "Content-Type": "text/event-stream" } }));
      vi.stubGlobal("fetch", fetchOpenAI);
      const { sessionId } = await start();
      const result = await turn(sessionId, sessionId);
      expect(fetchOpenAI).toHaveBeenCalledTimes(1);
      const requestBody = (index: number) => JSON.parse(String(fetchOpenAI.mock.calls[index][1]?.body));
      expect(requestBody(0)).not.toHaveProperty("reasoning");
      expect(result.message).toMatchObject({ text: "Aprendamos con un ejemplo.", origin: "model" });
      expect(result.message.presentation?.blocks.map(({ type }) => type)).toEqual(["flashcard", "quiz"]);
      expect((await load(sessionId)).messages.at(-1)).toEqual(result.message);

      vi.stubEnv("OPENAI_REASONING_EFFORT", " xhigh ");
      await turn(sessionId, uuid(), "¿Puedes usar otro ejemplo?");
      expect(requestBody(1)).toMatchObject({ reasoning: { effort: "xhigh" } });
      expect(requestBody(1).max_output_tokens).toBeGreaterThan(requestBody(0).max_output_tokens);
      expect(JSON.parse(requestBody(1).input)).not.toHaveProperty("reasoningEffort");

      vi.stubEnv("OPENAI_REASONING_EFFORT", "");
      await turn(sessionId, uuid(), "¿Puedes explicarlo otra vez?");
      expect(requestBody(2)).not.toHaveProperty("reasoning");
    });

    it("transmite el texto, guarda los bloques y añade la pregunta revisada", async () => {
      const { sessionId, partials, result } = await run({
        async *streamTurn(context) {
          expect(context).toMatchObject({ task: "lesson", allowedConcept: { title: "Números y operaciones" }, minutesAvailable: 20 });
          yield { type: "text", delta: "Hola" };
          yield { type: "text", delta: " mundo" };
          yield { type: "block", block: flashcard };
        },
      });
      expect(partials).toEqual(["Hola", "Hola mundo", "Hola mundo"]);
      expect(result.message.origin).toBe("model");
      const [card, quiz] = result.message.presentation!.blocks;
      expect(quiz.type).toBe("quiz");
      if (card.type !== "flashcard") throw new Error("Falta la tarjeta");
      const reveal = { eventId: uuid(), sessionId, activityId: card.activityId, action: "flashcard.reveal", payload: {} };
      expect((await postEvent(post(reveal))).status).toBe(200);
      expect((await load(sessionId)).messages.at(-1)).toEqual(result.message);
    });

    it("reintenta una vez una salida inválida y luego usa el respaldo", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      let calls = 0;
      const { result } = await run({
        async *streamTurn() {
          calls++;
          yield { type: "text", delta: "A medias" };
          throw new InvalidOutputError("json");
        },
      }, "Hola");
      expect(calls).toBe(2);
      expect(result.message.origin).toBe("curated");
      expect(result.message.text).not.toContain("A medias");
      expect(result.message.text).toContain("no está disponible");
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
