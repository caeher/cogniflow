import "server-only";
import { z } from "zod";
import { parseCurriculum, type Curriculum } from "@/lib/ai/curriculum";
import type { TutorContext } from "@/lib/ai/prompts";
import { getProvider, InvalidOutputError, type TutorProvider } from "@/lib/ai/provider";
import { getDb, type Queryable } from "@/lib/db";
import { presentationSchema, type Block } from "@/lib/genui/schema";
import { pageInfo } from "@/lib/pagination";
import type { CreateSessionInput, CreateSessionResult, DeclaredLevel, EventInput, EventResult, OnboardingDraft, TurnEvent, TurnInput, TurnResult } from "./contracts";
import { RequestError } from "./errors";
import { concepts, conceptTitle, prerequisites } from "./graph";
import { applyAttempt, masteryStatus } from "./mastery";
import { buildPlan } from "./prerequisites";
import { publicOptions, readQuestion, saveGeneratedQuestion, validModelQuestion, type ModelQuestion, type Question } from "./questions";
import { takeRequest } from "./request-limit";
import type { AttemptResult, Concept, DiagnosticQuestion, Evidence, Feedback, Language, LearningGraph, LearningSession, Mastery, Message, PaginatedProgress, Plan, SessionSummary } from "./types";

/**
 * Punto de entrada del servidor. Coordina base de datos, motor de dominio y LLM.
 * Las rutas de `/api/learning/*` validan la entrada, identifican al estudiante y llaman a estas funciones.
 */

const TURNS_PER_MINUTE = 12;
const SESSIONS_PER_MINUTE = 6;

type SessionRow = {
  id: string;
  goal: string;
  goal_concept: string;
  language: Language;
  minutes: number | null;
  declared_level: DeclaredLevel | null;
  curriculum: string | null;
  diagnostic_skipped: number;
};
type MessageRow = { id: string; role: Message["role"]; text: string; presentation: string | null; origin: Message["origin"] | null };

function curriculumOf(session: SessionRow): Curriculum | null {
  return session.curriculum ? JSON.parse(session.curriculum) as Curriculum : null;
}

function graphOf(session: SessionRow): LearningGraph {
  const { concepts: nodes, prerequisites: edges } = curriculumOf(session) ?? { concepts, prerequisites };
  return { concepts: nodes, prerequisites: edges };
}

function planFor(session: SessionRow, mastery: Mastery[]): Plan {
  const graph = graphOf(session);
  return buildPlan(session.goal_concept, graph.prerequisites, mastery, graph.concepts, session.language);
}

const missingProvider = () => new RequestError(503, "El proveedor de IA aún no está configurado.");

export async function createSession(
  learnerId: string,
  input: CreateSessionInput,
  signal = new AbortController().signal,
): Promise<CreateSessionResult> {
  const id = input.sessionId ?? crypto.randomUUID();
  const db = await getDb();
  async function findExisting(tx: Queryable) {
    if (input.onboarding) {
      const [account] = await tx.query<{ onboarded: number }>("SELECT onboarded FROM accounts WHERE learner_id = $1", [learnerId]);
      if (!account || account.onboarded) throw new RequestError(409, "Ya completaste el onboarding.");
      const draft = await readOnboardingDraft(tx, learnerId);
      if (draft?.goal === input.goal && draft.language === input.language &&
        draft.minutes === (input.minutes ?? null) && draft.level === input.onboarding.level) return draft;
    }
    const session = await findSession(tx, learnerId, id);
    if (!session) return null;
    if (session.goal !== input.goal || session.language !== input.language || session.minutes !== (input.minutes ?? null) ||
      session.declared_level !== (input.onboarding?.level ?? null)) throw new RequestError(409, "La sesión ya existe.");
    return sessionResult(tx, learnerId, session);
  }

  const existing = await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO learners (id, created_at, last_seen_at) VALUES ($1, $2, $2)
       ON CONFLICT (id) DO UPDATE SET last_seen_at = excluded.last_seen_at`,
      [learnerId, new Date().toISOString()],
    );
    const saved = await findExisting(tx);
    if (saved) return saved;
    if (!(await takeRequest(tx, "curriculum", learnerId, 60_000, SESSIONS_PER_MINUTE))) {
      throw new RequestError(429, "Demasiadas sesiones nuevas. Espera un minuto.");
    }
    return null;
  });
  if (existing) return existing;

  const provider = getProvider();
  if (!provider) throw missingProvider();
  const context = { goal: input.goal, language: input.language, minutes: input.minutes, declaredLevel: input.onboarding?.level ?? null };
  const generated = await generateCurriculum(provider, context, signal, id);
  const { goalConcept, diagnostic, ...curriculum } = generated;
  signal.throwIfAborted();

  return db.transaction(async (tx) => {
    await lockLearner(tx, learnerId);
    const saved = await findExisting(tx);
    if (saved) return saved;
    const now = new Date().toISOString();
    await tx.query(
      `INSERT INTO sessions (id, learner_id, goal, goal_concept, language, minutes, created_at, declared_level, curriculum)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING`,
      [id, learnerId, input.goal, goalConcept, input.language, input.minutes ?? null, now, input.onboarding?.level ?? null, JSON.stringify(curriculum)],
    );
    const session = await findSession(tx, learnerId, id);
    if (!session) throw new RequestError(409, "La sesión ya existe.");
    if (input.onboarding) {
      const [updated] = await tx.query(
        "UPDATE accounts SET onboarding_session_id = $1 WHERE learner_id = $2 AND onboarded = 0 RETURNING learner_id",
        [id, learnerId],
      );
      if (!updated) throw new RequestError(409, "Ya completaste el onboarding.");
    }
    await insertMessage(tx, id, { id: userMessageId(id), role: "user", text: input.goal });

    for (const [position, item] of diagnostic.entries()) {
      const question = await saveGeneratedQuestion(tx, id, item.concept, item);
      await createQuiz(tx, id, question, position);
    }
    return sessionResult(tx, learnerId, session);
  });
}

async function generateCurriculum(
  provider: TutorProvider,
  context: Parameters<TutorProvider["generateCurriculum"]>[0],
  signal: AbortSignal,
  id: string,
) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const output = parseCurriculum(await provider.generateCurriculum(context, signal), id);
      if (output) return output;
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof InvalidOutputError) continue;
      console.error("No se pudo generar la ruta:", error instanceof Error ? error.message : error);
      break;
    }
  }
  throw new RequestError(502, "No pudimos generar tu diagnóstico y tu ruta. Inténtalo de nuevo.");
}

export async function getOnboardingDraft(learnerId: string) {
  return readOnboardingDraft(await getDb(), learnerId);
}

async function readOnboardingDraft(tx: Queryable, learnerId: string): Promise<OnboardingDraft | null> {
  const [session] = await tx.query<SessionRow>(
    `SELECT s.* FROM accounts a JOIN sessions s ON s.id = a.onboarding_session_id AND s.learner_id = a.learner_id
     WHERE a.learner_id = $1 AND a.onboarded = 0`,
    [learnerId],
  );
  if (!session?.declared_level) return null;
  return {
    ...(await sessionResult(tx, learnerId, session)),
    goal: session.goal,
    language: session.language,
    minutes: session.minutes,
    level: session.declared_level,
  };
}

async function pendingDiagnostic(tx: Queryable, session: SessionRow): Promise<DiagnosticQuestion[]> {
  if (session.diagnostic_skipped) return [];
  const unanswered = await tx.query<{ id: string; question_id: string }>(
    `SELECT a.id, a.question_id FROM activities a LEFT JOIN attempts t ON t.activity_id = a.id
     WHERE a.session_id = $1 AND a.diagnostic_position IS NOT NULL AND t.id IS NULL ORDER BY a.diagnostic_position`,
    [session.id],
  );
  const diagnostic: DiagnosticQuestion[] = [];
  for (const { id, question_id } of unanswered) {
    const item = await readQuestion(tx, session.id, question_id);
    if (item) diagnostic.push({ id, concept: item.concept, question: item.question, options: publicOptions(item) });
  }
  return diagnostic;
}

async function sessionResult(tx: Queryable, learnerId: string, session: SessionRow): Promise<CreateSessionResult> {
  const curriculum = curriculumOf(session);
  return {
    sessionId: session.id,
    diagnostic: await pendingDiagnostic(tx, session),
    plan: planFor(session, await readMastery(tx, learnerId, graphOf(session).concepts)),
    ...(curriculum && { concepts: curriculum.concepts, introduction: curriculum.introduction }),
  };
}

export async function skipDiagnostic(learnerId: string, sessionId: string) {
  const db = await getDb();
  const [updated] = await db.query(
    "UPDATE sessions SET diagnostic_skipped = 1 WHERE id = $1 AND learner_id = $2 RETURNING id",
    [sessionId, learnerId],
  );
  if (!updated) throw new RequestError(404, "No encontrado");
  return {};
}

/** `null` si no existe o es de otra persona: no se distingue un caso del otro. */
export async function getSession(learnerId: string, sessionId: string): Promise<LearningSession | null> {
  if (!z.uuid().safeParse(sessionId).success) return null;
  const db = await getDb();
  const session = await findSession(db, learnerId, sessionId);
  if (!session) return null;
  const rows = await db.query<MessageRow>(
    "SELECT id, role, text, presentation, origin FROM messages WHERE session_id = $1 ORDER BY seq",
    [sessionId],
  );
  const graph = graphOf(session);
  const mastery = await readMastery(db, learnerId, graph.concepts);
  return {
    id: session.id,
    title: session.goal,
    goal: session.goal,
    language: session.language,
    demo: false,
    messages: rows.map(toMessage),
    plan: planFor(session, mastery),
    mastery,
    graph,
    diagnostic: rows.some(({ role }) => role === "assistant") ? [] : await pendingDiagnostic(db, session),
  };
}

export async function listSessions(learnerId: string, limit = 20, offset = 0): Promise<SessionSummary[]> {
  const db = await getDb();
  return db.query(
    `SELECT id, goal AS title, created_at AS "createdAt" FROM sessions WHERE learner_id = $1
     ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`,
    [learnerId, limit, offset],
  );
}

export async function getSessionHistory(learnerId: string, page: number, pageSize: number) {
  const db = await getDb();
  const [count] = await db.query<{ total: string | number }>(
    "SELECT COUNT(*) AS total FROM sessions WHERE learner_id = $1",
    [learnerId],
  );
  const info = pageInfo(Number(count.total), pageSize, page);
  return { sessions: await listSessions(learnerId, info.end - info.offset, info.offset), info };
}

export async function getProgress(learnerId: string | null, page = 1, pageSize = 20): Promise<PaginatedProgress> {
  if (!learnerId) return { mastery: [], evidence: [], concepts: [], evidencePage: pageInfo(0, pageSize, page) };
  const db = await getDb();
  const sessions = await db.query<Pick<SessionRow, "curriculum">>(
    "SELECT curriculum FROM sessions WHERE learner_id = $1 ORDER BY created_at DESC, id DESC",
    [learnerId],
  );
  const nodes = new Map<string, Concept>();
  for (const { curriculum } of sessions) {
    for (const concept of curriculum ? (JSON.parse(curriculum) as Curriculum).concepts : concepts) nodes.set(concept.slug, concept);
  }
  const catalog = [...nodes.values()];
  const [count] = await db.query<{ total: string | number }>(
    "SELECT COUNT(*) AS total FROM attempts WHERE learner_id = $1",
    [learnerId],
  );
  const evidencePage = pageInfo(Number(count.total), pageSize, page);
  return {
    mastery: await readMastery(db, learnerId, catalog),
    evidence: await readEvidence(db, learnerId, evidencePage.end - evidencePage.offset, null, evidencePage.offset),
    evidencePage,
    concepts: catalog,
  };
}

/** Secuencia: autorizar → evaluar → actualizar dominio → recalcular ruta, todo en una transacción. */
export async function handleEvent(learnerId: string, event: EventInput): Promise<EventResult> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    await lockLearner(tx, learnerId);
    const [previous] = await tx.query<{ learner_id: string; result: string }>(
      "SELECT learner_id, result FROM learning_events WHERE event_id = $1",
      [event.eventId],
    );
    if (previous) {
      if (previous.learner_id !== learnerId) throw new RequestError(409, "El evento ya existe");
      return JSON.parse(previous.result) as EventResult;
    }
    const [activity] = await tx.query<{ id: string; type: Block["type"]; question_id: string | null }>(
      `SELECT a.id, a.type, a.question_id FROM activities a JOIN sessions s ON s.id = a.session_id
       WHERE a.id = $1 AND s.id = $2 AND s.learner_id = $3`,
      [event.activityId, event.sessionId, learnerId],
    );
    if (!activity) throw new RequestError(404, "No encontrado");

    const now = new Date().toISOString();
    let result: EventResult = {};
    if (event.action === "quiz.submit") {
      const question = activity.question_id && await readQuestion(tx, event.sessionId, activity.question_id);
      if (activity.type !== "quiz" || !question) throw new RequestError(400, "La actividad no es una pregunta");
      const session = (await findSession(tx, learnerId, event.sessionId))!;
      const feedback = await recordAttempt(tx, learnerId, activity.id, question, event.payload, now, session.language);
      const mastery = await readMastery(tx, learnerId, graphOf(session).concepts);
      result = { feedback, mastery, nextPlan: planFor(session, mastery) };
    } else if (activity.type !== (event.action === "flashcard.reveal" ? "flashcard" : "gradient")) {
      throw new RequestError(400, "La acción no corresponde a la actividad");
    }
    await tx.query(
      `INSERT INTO learning_events (event_id, session_id, learner_id, action, payload, result, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [event.eventId, event.sessionId, learnerId, event.action, JSON.stringify(event.payload), JSON.stringify(result), now],
    );
    return result;
  });
}

/** Solo puntúa el primer intento de cada actividad: después, el feedback ya reveló la respuesta. */
async function recordAttempt(
  tx: Queryable,
  learnerId: string,
  activityId: string,
  question: Question,
  { optionId, hintUsed }: { optionId: string; hintUsed: boolean },
  now: string,
  language: Language,
): Promise<Feedback> {
  const option = question.options.find(({ id }) => id === optionId);
  if (!option) throw new RequestError(400, "La opción no existe");
  const result: AttemptResult = optionId !== question.answer ? "incorrect" : hintUsed ? "correct_with_hint" : "correct";

  const [seen] = await tx.query(
    "SELECT id FROM attempts WHERE learner_id = $1 AND question_id = $2 LIMIT 1",
    [learnerId, question.id],
  );
  const scored = await tx.query(
    `INSERT INTO attempts (id, activity_id, learner_id, concept, question_id, option_id, result, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (activity_id) DO NOTHING RETURNING id`,
    [crypto.randomUUID(), activityId, learnerId, question.concept, question.id, optionId, result, now],
  );
  if (!scored.length) return { result, message: `${option.feedback} ${language === "en" ? "This repetition does not change your mastery." : "Esta repetición no cambia tu dominio."}` };

  const [current] = await readMastery(tx, learnerId, [{ slug: question.concept }]);
  const next = applyAttempt(current, result, !seen, now);
  await tx.query(
    `INSERT INTO mastery (learner_id, concept, score, evidence_count, last_reviewed_at) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (learner_id, concept) DO UPDATE SET
       score = excluded.score, evidence_count = excluded.evidence_count, last_reviewed_at = excluded.last_reviewed_at`,
    [learnerId, question.concept, next.score, next.evidenceCount, now],
  );
  return { result, message: option.feedback };
}

type Turn = {
  session: SessionRow;
  mastery: Mastery[];
  plan: Plan;
  evidence: Evidence[];
  history: Message[];
  recentQuestions: string[];
};
type TurnProvider = Pick<TutorProvider, "streamTurn" | "generateAssessment">;

/**
 * Prepara el turno y devuelve sus eventos. Los errores previstos (404, 429) se lanzan aquí,
 * antes de empezar la respuesta en streaming.
 */
export async function startTurn(
  learnerId: string,
  input: TurnInput,
  signal: AbortSignal,
  provider: TurnProvider | null = getProvider(),
): Promise<AsyncGenerator<TurnEvent>> {
  const db = await getDb();
  const turn = await db.transaction(async (tx): Promise<Turn | TurnResult> => {
    await lockLearner(tx, learnerId);
    const session = await findSession(tx, learnerId, input.sessionId);
    if (!session) throw new RequestError(404, "No encontrado");
    const mastery = await readMastery(tx, learnerId, graphOf(session).concepts);
    const plan = planFor(session, mastery);

    const saved = await findTurn(tx, input);
    if (saved) return { message: saved, plan, mastery };
    if (!provider) throw missingProvider();

    if (!(await takeRequest(tx, "turn", learnerId, 60_000, TURNS_PER_MINUTE))) {
      throw new RequestError(429, "Demasiadas peticiones seguidas. Espera un minuto.");
    }

    const history = await tx.query<MessageRow>(
      "SELECT id, role, text, presentation, origin FROM messages WHERE session_id = $1 ORDER BY seq DESC LIMIT 6",
      [session.id],
    );
    if (input.text) await insertMessage(tx, session.id, { id: userMessageId(input.turnId), role: "user", text: input.text });
    return {
      session,
      mastery,
      plan,
      evidence: await readEvidence(tx, learnerId, 5, session.id),
      recentQuestions: await readRecentQuestions(tx, session.id, plan.nextConcept),
      history: history.reverse().map(toMessage).filter(({ id }) => id !== userMessageId(input.turnId)),
    };
  });
  return "message" in turn ? replay(turn) : generate(learnerId, input, turn, provider, signal);
}

async function* replay(result: TurnResult): AsyncGenerator<TurnEvent> {
  yield { type: "done", ...result };
}

/** Una salida inválida se reintenta una vez. Solo se publica un turno completo. */
async function* generate(
  learnerId: string,
  input: TurnInput,
  turn: Turn,
  provider: TurnProvider | null,
  signal: AbortSignal,
): AsyncGenerator<TurnEvent> {
  const context = tutorContext(input, turn);
  for (let attempt = 0; provider && !signal.aborted && attempt < 2; attempt++) {
    let text = "";
    let blocks: Block[] = [];
    let assessment: ModelQuestion | undefined;
    let needsAssessment = context.task === "lesson";
    try {
      for await (const chunk of provider.streamTurn(context, signal)) {
        if (chunk.type === "assessment") {
          needsAssessment = true;
          assessment = validModelQuestion.safeParse(chunk.question).data;
          continue;
        }
        if (chunk.type === "text") text += chunk.delta;
        else if (chunk.type === "block") blocks.push(chunk.block);
        else [text, blocks, assessment, needsAssessment] = ["", [], undefined, context.task === "lesson"];
        yield chunk;
      }
      if (signal.aborted) return;
      if (!text.trim()) throw new InvalidOutputError("El turno no incluyó una explicación.");
    } catch (error) {
      if (signal.aborted) return;
      console.error("El tutor no pudo responder:", error instanceof Error ? error.message : error);
      yield { type: "reset" };
      // Los errores de red o de la API ya los reintenta el SDK.
      if (!(error instanceof InvalidOutputError)) break;
      continue;
    }
    if (needsAssessment && !assessment && provider.generateAssessment) {
      const { allowedConcept, declaredLevel, language, recentQuestions, studentMessage } = context;
      try {
        const replacement = await provider.generateAssessment(
          { allowedConcept, declaredLevel, language, recentQuestions, studentMessage, lessonText: text.slice(0, 1500) },
          AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
        );
        assessment = validModelQuestion.safeParse(replacement).data;
      } catch {
        // Se puede guardar la explicación aunque falle esta petición adicional.
      }
    }
    if (signal.aborted) return;
    if (needsAssessment && !assessment) console.warn("Se guardó el turno sin una evaluación válida.");
    return yield { type: "done", ...(await saveTurn(learnerId, input, turn, { text, blocks, assessment })) };
  }

  if (signal.aborted) return;
  yield { type: "error", error: "No pudimos generar el turno del tutor. Inténtalo de nuevo." };
}

/** Guarda el mensaje y añade una pregunta puntuable cuando hay una evaluación válida. */
async function saveTurn(
  learnerId: string,
  input: TurnInput,
  { session, plan }: Turn,
  content: { text: string; blocks: Block[]; assessment?: ModelQuestion },
): Promise<TurnResult> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    await lockLearner(tx, learnerId);
    let message = await findTurn(tx, input);
    if (!message) {
      const blocks: Block[] = [];
      for (const block of content.blocks) {
        if (block.type !== "flashcard" && block.type !== "gradient") blocks.push(block);
        else blocks.push({ ...block, activityId: await insertActivity(tx, session.id, plan.nextConcept, block.type) });
      }
      if (content.assessment) {
        const question = await saveGeneratedQuestion(tx, session.id, plan.nextConcept, content.assessment);
        blocks.push(await createQuiz(tx, session.id, question));
      }
      message = {
        id: input.turnId,
        role: "assistant",
        text: content.text,
        origin: "model",
        ...(blocks.length > 0 && { presentation: presentationSchema.parse({ version: 1, blocks }) }),
      };
      await insertMessage(tx, session.id, message);
    }
    // El dominio pudo cambiar mientras se generaba el texto.
    const mastery = await readMastery(tx, learnerId, graphOf(session).concepts);
    return { message, mastery, plan: planFor(session, mastery) };
  });
}

function tutorContext(input: TurnInput, { session, mastery, plan, evidence, history, recentQuestions }: Turn): TutorContext {
  const graph = graphOf(session);
  const { title, description } = graph.concepts.find(({ slug }) => slug === plan.nextConcept)!;
  return {
    task: input.text ? "reply" : "lesson",
    studentMessage: input.text,
    objective: session.goal,
    allowedConcept: { title, description },
    recommendation: plan.reason,
    knownPrerequisites: graph.concepts.filter(({ slug }) => mastery.some(({ concept, status }) => slug === concept && status === "provisional"))
      .map(({ title }) => title),
    recentAttempts: evidence.map(({ activity, result }) => ({ activity, result })),
    recentQuestions,
    recentMessages: history.map(({ role, text }) => ({ role, text: text.slice(0, 1500) })),
    minutesAvailable: session.minutes,
    declaredLevel: session.declared_level,
    language: session.language,
  };
}

async function createQuiz(tx: Queryable, sessionId: string, item: Question, position: number | null = null) {
  const activityId = await insertActivity(tx, sessionId, item.concept, "quiz", item.id, position);
  // Se copian solo los campos públicos: ni `answer` ni `feedback` salen de aquí.
  return { type: "quiz" as const, activityId, question: item.question, options: publicOptions(item) };
}

async function insertActivity(
  tx: Queryable,
  sessionId: string,
  concept: string,
  type: Block["type"],
  questionId: string | null = null,
  position: number | null = null,
) {
  const id = crypto.randomUUID();
  await tx.query(
    `INSERT INTO activities (id, session_id, concept, type, question_id, created_at, diagnostic_position)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [id, sessionId, concept, type, questionId, new Date().toISOString(), position],
  );
  return id;
}

/** El mensaje del tutor usa el `turnId`; el del estudiante, uno derivado. Así un turno repetido no se duplica. */
const userMessageId = (turnId: string) => `${turnId}-user`;

/** Requiere el bloqueo del estudiante: `seq` se calcula a partir del último mensaje. */
async function insertMessage(tx: Queryable, sessionId: string, message: Message) {
  await tx.query(
    `INSERT INTO messages (id, session_id, seq, role, text, presentation, origin, created_at)
     SELECT $1, $2, COALESCE(MAX(seq), 0) + 1, $3, $4, $5, $6, $7 FROM messages WHERE session_id = $2
     ON CONFLICT (id) DO NOTHING`,
    [
      message.id,
      sessionId,
      message.role,
      message.text,
      message.presentation ? JSON.stringify(message.presentation) : null,
      message.origin ?? null,
      new Date().toISOString(),
    ],
  );
}

async function findTurn(tx: Queryable, { turnId, sessionId }: TurnInput): Promise<Message | undefined> {
  const [row] = await tx.query<MessageRow & { session_id: string }>(
    "SELECT id, session_id, role, text, presentation, origin FROM messages WHERE id = $1",
    [turnId],
  );
  if (row && row.session_id !== sessionId) throw new RequestError(409, "El turno ya existe");
  return row && toMessage(row);
}

const toMessage = ({ id, role, text, presentation, origin }: MessageRow): Message => ({
  id,
  role,
  text,
  ...(presentation && { presentation: JSON.parse(presentation) }),
  ...(origin && { origin }),
});

/** Bloquea la fila hasta el final de la transacción: las escrituras de un mismo estudiante van en fila. */
async function lockLearner(tx: Queryable, learnerId: string) {
  await tx.query("UPDATE learners SET last_seen_at = $1 WHERE id = $2", [new Date().toISOString(), learnerId]);
}

async function findSession(tx: Queryable, learnerId: string, sessionId: string): Promise<SessionRow | undefined> {
  const [session] = await tx.query<SessionRow>(
    "SELECT * FROM sessions WHERE id = $1 AND learner_id = $2",
    [sessionId, learnerId],
  );
  return session;
}

type MasteryRow = { concept: string; score: number; evidence_count: number; last_reviewed_at: string };

/** Un valor por concepto del grafo; sin intentos, `score` es null. */
async function readMastery(tx: Queryable, learnerId: string, nodes: Pick<Concept, "slug">[]): Promise<Mastery[]> {
  const rows = await tx.query<MasteryRow>("SELECT concept, score, evidence_count, last_reviewed_at FROM mastery WHERE learner_id = $1", [learnerId]);
  const byConcept = new Map(rows.map((row) => [row.concept, row]));
  return nodes.map(({ slug }) => {
    const row = byConcept.get(slug);
    const [score, evidenceCount] = [row?.score ?? null, row?.evidence_count ?? 0];
    return { concept: slug, score, evidenceCount, lastReviewedAt: row?.last_reviewed_at ?? null, status: masteryStatus(score, evidenceCount) };
  });
}

async function readEvidence(tx: Queryable, learnerId: string, limit: number, sessionId: string | null = null, offset = 0): Promise<Evidence[]> {
  const rows = await tx.query<{ id: string; concept: string; session_id: string; question_id: string; result: AttemptResult; created_at: string }>(
    `SELECT t.id, t.concept, a.session_id, t.question_id, t.result, t.created_at
     FROM attempts t JOIN activities a ON a.id = t.activity_id
     WHERE t.learner_id = $1 AND (CAST($3 AS TEXT) IS NULL OR a.session_id = $3)
     ORDER BY t.created_at DESC, t.id DESC LIMIT $2 OFFSET $4`,
    [learnerId, limit, sessionId, offset],
  );
  const evidence: Evidence[] = [];
  for (const { id, concept, session_id, question_id, result, created_at } of rows) {
    const question = await readQuestion(tx, session_id, question_id);
    evidence.push({ id, concept, activity: question?.question ?? conceptTitle(concept), result, createdAt: created_at });
  }
  return evidence;
}

async function readRecentQuestions(tx: Queryable, sessionId: string, concept: string): Promise<string[]> {
  const rows = await tx.query<{ question_id: string }>(
    `SELECT question_id FROM activities WHERE session_id = $1 AND concept = $2 AND type = 'quiz'
     ORDER BY created_at DESC LIMIT 8`,
    [sessionId, concept],
  );
  const questions: string[] = [];
  for (const { question_id } of rows) {
    const item = await readQuestion(tx, sessionId, question_id);
    if (item) questions.push(item.question);
  }
  return questions;
}
