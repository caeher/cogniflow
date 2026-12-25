// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postEvent } from "@/app/api/learning/events/route";
import { GET as getProgress } from "@/app/api/learning/progress/route";
import { GET as readSession } from "@/app/api/learning/sessions/[id]/route";
import { POST as createSession } from "@/app/api/learning/sessions/route";
import { POST as postTurn } from "@/app/api/learning/turns/route";
import { InvalidOutputError, type TutorProvider } from "@/lib/ai/provider";
import { readTurn } from "@/lib/client/http-client";
import { openDb, type Db } from "@/lib/db";
import { streamEvents } from "@/lib/learning/http";
import { startTurn } from "@/lib/learning/orchestrator";
import { questions } from "@/lib/learning/questions";
import type { CreateSessionResult, EventResult } from "@/lib/learning/contracts";
import type { LearningSession, Progress } from "@/lib/learning/types";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
  }),
}));

const shared = globalThis as typeof globalThis & { cogniflowDb?: Promise<Db> };
const folder = mkdtempSync(join(tmpdir(), "cogniflow-"));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const post = (body: unknown) =>
  new Request("http://localhost/api", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });
const uuid = () => crypto.randomUUID();
const answerTo = (text: string) => questions.find(({ question }) => question === text)!.answer;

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

describe.each(["sqlite", "postgres"] as const)("API de aprendizaje en %s", (kind) => {
  let config: { DATABASE_URL?: string; SQLITE_PATH?: string };
  let stop = async () => {};
  beforeAll(async () => {
    if (kind === "postgres") {
      const server = await postgresUrl();
      config = { DATABASE_URL: server.url };
      stop = server.stop;
    } else config = { SQLITE_PATH: join(folder, "nueva", "prueba.db") };
    shared.cogniflowDb = openDb(config);
    expect((await shared.cogniflowDb).kind).toBe(kind);
  }, 30_000);
  afterAll(async () => {
    await (await shared.cogniflowDb)?.close();
    shared.cogniflowDb = undefined;
    await stop();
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
    shared.cogniflowDb = openDb(config);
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
      if (visitor === "otra persona") await start();
      expect((await read()).status).toBe(404);
      expect((await submit(sessionId, diagnostic[0].id, "a")).status).toBe(404);
      expect((await postTurn(post({ sessionId, turnId: uuid() }))).status).toBe(404);
    }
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
      const events = await startTurn([...jar.values()][0], { sessionId, turnId: uuid(), text }, controller.signal, provider);
      const partials: string[] = [];
      const result = await readTurn(streamEvents(events, controller), (partial) => partials.push(partial.text));
      return { sessionId, partials, result };
    };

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
