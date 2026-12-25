import "server-only";
import { z } from "zod";
import type { TutorContext } from "@/lib/ai/prompts";
import { getProvider, InvalidOutputError, type TutorProvider } from "@/lib/ai/provider";
import { getDb, type Queryable } from "@/lib/db";
import { presentationSchema, type Block } from "@/lib/genui/schema";
import type { CreateSessionInput, CreateSessionResult, DeclaredLevel, EventInput, EventResult, OnboardingDraft, TurnEvent, TurnInput, TurnResult } from "./contracts";
import { RequestError } from "./errors";
import { concepts, conceptTitle, prerequisites } from "./graph";
import { applyAttempt, masteryStatus } from "./mastery";
import { buildPlan, orderedPrerequisites } from "./prerequisites";
import { lessons, matchGoal, questions, questionsById, type Question } from "./questions";
import { takeRequest } from "./request-limit";
import type { AttemptResult, Evidence, Feedback, Language, LearningSession, Mastery, Message, Plan, Progress } from "./types";

/**
 * Punto de entrada del servidor. Coordina base de datos, motor de dominio y LLM.
 * Las rutas de `/api/learning/*` validan la entrada, identifican al estudiante y llaman a estas funciones.
 */

/** Su ruta recorre casi todo el grafo: sirve cuando el objetivo no coincide con ningún concepto. */
const DEFAULT_GOAL = "descenso";
const DIAGNOSTIC_SIZE = 3;
const TURNS_PER_MINUTE = 12;

type SessionRow = { id: string; goal: string; goal_concept: string; language: Language; minutes: number | null; declared_level: DeclaredLevel | null };
type MessageRow = { id: string; role: Message["role"]; text: string; presentation: string | null; origin: Message["origin"] | null };

export async function createSession(learnerId: string, input: CreateSessionInput): Promise<CreateSessionResult> {
  const id = crypto.randomUUID();
  const goalConcept = matchGoal(input.goal) ?? DEFAULT_GOAL;
  const db = await getDb();
  return db.transaction(async (tx) => {
    const now = new Date().toISOString();
    await tx.query(
      `INSERT INTO learners (id, created_at, last_seen_at) VALUES ($1, $2, $2)
       ON CONFLICT (id) DO UPDATE SET last_seen_at = excluded.last_seen_at`,
      [learnerId, now],
    );
    if (input.onboarding) {
      const draft = await readOnboardingDraft(tx, learnerId);
      if (
        draft?.goal === input.goal && draft.language === input.language &&
        draft.minutes === (input.minutes ?? null) && draft.level === input.onboarding.level
      ) return draft;
    }
    await tx.query(
      `INSERT INTO sessions (id, learner_id, goal, goal_concept, language, minutes, created_at, declared_level)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [id, learnerId, input.goal, goalConcept, input.language, input.minutes ?? null, now, input.onboarding?.level ?? null],
    );
    if (input.onboarding) {
      const [updated] = await tx.query(
        "UPDATE accounts SET onboarding_session_id = $1 WHERE learner_id = $2 AND onboarded = 0 RETURNING learner_id",
        [id, learnerId],
      );
      if (!updated) throw new RequestError(409, "Ya completaste el onboarding.");
    }
    await insertMessage(tx, id, { id: userMessageId(id), role: "user", text: input.goal });

    const selected = pickDiagnostic(goalConcept, await countAttempts(tx, learnerId));
    const diagnostic = [];
    for (const [position, item] of selected.entries()) {
      const { activityId, question, options } = await createQuiz(tx, id, item, position);
      diagnostic.push({ id: activityId, concept: item.concept, question, options });
    }
    return { sessionId: id, diagnostic, plan: buildPlan(goalConcept, prerequisites, await readMastery(tx, learnerId)) };
  });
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
  const unanswered = await tx.query<{ id: string; question_id: string }>(
    `SELECT a.id, a.question_id FROM activities a LEFT JOIN attempts t ON t.activity_id = a.id
     WHERE a.session_id = $1 AND a.diagnostic_position IS NOT NULL AND t.id IS NULL ORDER BY a.diagnostic_position`,
    [session.id],
  );
  const diagnostic = unanswered.flatMap(({ id, question_id }) => {
    const item = questionsById.get(question_id);
    if (!item) return [];
    const { concept, question, options } = item;
    return [{ id, concept, question, options: options.map(({ id, label }) => ({ id, label })) }];
  });
  return {
    sessionId: session.id,
    goal: session.goal,
    language: session.language,
    minutes: session.minutes,
    level: session.declared_level,
    diagnostic,
    plan: buildPlan(session.goal_concept, prerequisites, await readMastery(tx, learnerId)),
  };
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
  const mastery = await readMastery(db, learnerId);
  return {
    id: session.id,
    title: session.goal,
    goal: session.goal,
    language: session.language,
    demo: false,
    messages: rows.map(toMessage),
    plan: buildPlan(session.goal_concept, prerequisites, mastery),
    mastery,
  };
}

export async function listSessions(learnerId: string): Promise<{ id: string; title: string }[]> {
  const db = await getDb();
  return db.query("SELECT id, goal AS title FROM sessions WHERE learner_id = $1 ORDER BY created_at DESC LIMIT 20", [learnerId]);
}

export async function getProgress(learnerId: string | null): Promise<Progress> {
  if (!learnerId) return { mastery: fillMastery([]), evidence: [] };
  const db = await getDb();
  return { mastery: await readMastery(db, learnerId), evidence: await readEvidence(db, learnerId, 20) };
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
      const question = questionsById.get(activity.question_id ?? "");
      if (activity.type !== "quiz" || !question) throw new RequestError(400, "La actividad no es una pregunta");
      const session = (await findSession(tx, learnerId, event.sessionId))!;
      const feedback = await recordAttempt(tx, learnerId, activity.id, question, event.payload, now);
      const mastery = await readMastery(tx, learnerId);
      result = { feedback, mastery, nextPlan: buildPlan(session.goal_concept, prerequisites, mastery) };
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
): Promise<Feedback> {
  const option = question.options.find(({ id }) => id === optionId);
  if (!option) throw new RequestError(400, "La opción no existe");
  const result: AttemptResult = optionId !== question.answer ? "incorrect" : hintUsed ? "correct_with_hint" : "correct";

  const seen = (await countAttempts(tx, learnerId)).has(question.id);
  const scored = await tx.query(
    `INSERT INTO attempts (id, activity_id, learner_id, concept, question_id, option_id, result, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (activity_id) DO NOTHING RETURNING id`,
    [crypto.randomUUID(), activityId, learnerId, question.concept, question.id, optionId, result, now],
  );
  if (!scored.length) return { result, message: `${option.feedback} Esta repetición no cambia tu dominio.` };

  const current = (await readMastery(tx, learnerId)).find(({ concept }) => concept === question.concept)!;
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
};

/**
 * Prepara el turno y devuelve sus eventos. Los errores previstos (404, 429) se lanzan aquí,
 * antes de empezar la respuesta en streaming.
 */
export async function startTurn(
  learnerId: string,
  input: TurnInput,
  signal: AbortSignal,
  provider: TutorProvider | null = getProvider(),
): Promise<AsyncGenerator<TurnEvent>> {
  const db = await getDb();
  const turn = await db.transaction(async (tx): Promise<Turn | TurnResult> => {
    await lockLearner(tx, learnerId);
    const session = await findSession(tx, learnerId, input.sessionId);
    if (!session) throw new RequestError(404, "No encontrado");
    const mastery = await readMastery(tx, learnerId);
    const plan = buildPlan(session.goal_concept, prerequisites, mastery);

    const saved = await findTurn(tx, input);
    if (saved) return { message: saved, plan, mastery };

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
      evidence: await readEvidence(tx, learnerId, 5),
      history: history.reverse().map(toMessage).filter(({ id }) => id !== userMessageId(input.turnId)),
    };
  });
  return "message" in turn ? replay(turn) : generate(learnerId, input, turn, provider, signal);
}

async function* replay(result: TurnResult): AsyncGenerator<TurnEvent> {
  yield { type: "done", ...result };
}

/** Salida inválida: un reintento. Si no hay modelo o vuelve a fallar, usa el material preparado y lo marca. */
async function* generate(
  learnerId: string,
  input: TurnInput,
  turn: Turn,
  provider: TutorProvider | null,
  signal: AbortSignal,
): AsyncGenerator<TurnEvent> {
  const { goal } = turn.session;
  // El turno inicial usa el id de la sesión.
  const isFirst = input.turnId === turn.session.id;
  const note =
    isFirst && !matchGoal(goal)
      ? "Tu objetivo no coincide con ningún concepto del catálogo, que por ahora cubre fundamentos de Machine Learning. Empezamos por la ruta hacia el descenso del gradiente.\n\n"
      : "";
  for (let attempt = 0; provider && !signal.aborted && attempt < 2; attempt++) {
    let text = note;
    let blocks: Block[] = [];
    if (note) yield { type: "text", delta: note };
    try {
      for await (const chunk of provider.streamTurn(tutorContext(input, turn), signal)) {
        if (chunk.type === "text") text += chunk.delta;
        else if (chunk.type === "block") blocks.push(chunk.block);
        else [text, blocks] = [note, []];
        yield chunk;
        if (chunk.type === "reset" && note) yield { type: "text", delta: note };
      }
      if (signal.aborted) return;
    } catch (error) {
      if (signal.aborted) return;
      console.error("El tutor no pudo responder:", error instanceof Error ? error.message : error);
      yield { type: "reset" };
      // Los errores de red o de la API ya los reintenta el SDK.
      if (!(error instanceof InvalidOutputError)) break;
      continue;
    }
    return yield { type: "done", ...(await saveTurn(learnerId, input, turn, { text, blocks, origin: "model" })) };
  }

  if (signal.aborted) return;
  const lesson = lessons[turn.plan.nextConcept];
  const intro = provider
    ? "El tutor con IA no está disponible en este momento."
    : "El tutor con IA no está configurado, así que no puedo responder a preguntas abiertas.";
  const text = note + (input.text
    ? `${intro} Este es el material preparado sobre lo que toca ahora.\n\n${turn.plan.reason}\n\n${lesson.text}`
    : lesson.text);
  yield { type: "text", delta: text };
  if (signal.aborted) return;
  yield { type: "done", ...(await saveTurn(learnerId, input, turn, { text, blocks: lesson.blocks, origin: "curated" })) };
}

/** Asigna los identificadores de actividad y guarda el mensaje. Una lección termina con una pregunta puntuable. */
async function saveTurn(
  learnerId: string,
  input: TurnInput,
  { session, plan }: Turn,
  content: { text: string; blocks: Block[]; origin: "model" | "curated" },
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
      if (!input.text) {
        const next = pickQuestion(plan.nextConcept, await countAttempts(tx, learnerId));
        blocks.push(await createQuiz(tx, session.id, next));
      }
      message = {
        id: input.turnId,
        role: "assistant",
        text: content.text,
        origin: content.origin,
        ...(blocks.length > 0 && { presentation: presentationSchema.parse({ version: 1, blocks }) }),
      };
      await insertMessage(tx, session.id, message);
    }
    // El dominio pudo cambiar mientras se generaba el texto.
    const mastery = await readMastery(tx, learnerId);
    return { message, mastery, plan: buildPlan(session.goal_concept, prerequisites, mastery) };
  });
}

function tutorContext(input: TurnInput, { session, mastery, plan, evidence, history }: Turn): TutorContext {
  const { title, description } = concepts.find(({ slug }) => slug === plan.nextConcept)!;
  return {
    task: input.text ? "reply" : "lesson",
    studentMessage: input.text,
    objective: session.goal,
    allowedConcept: { title, description },
    recommendation: plan.reason,
    knownPrerequisites: mastery.filter(({ status }) => status === "provisional").map(({ concept }) => conceptTitle(concept)),
    recentAttempts: evidence.map(({ activity, result }) => ({ activity, result })),
    recentMessages: history.map(({ role, text }) => ({ role, text: text.slice(0, 1500) })),
    minutesAvailable: session.minutes,
    declaredLevel: session.declared_level,
    language: session.language,
  };
}

/** Preguntas sobre los prerrequisitos más cercanos al objetivo; si hay pocos, también sobre el objetivo. */
function pickDiagnostic(goal: string, attempts: Map<string, number>): Question[] {
  const path = orderedPrerequisites(goal, prerequisites);
  const slugs = path.length >= DIAGNOSTIC_SIZE ? path : [...path, goal];
  const ranked = slugs.map((slug) => rankQuestions(slug, attempts));
  const picked: Question[] = [];
  // Una pregunta por concepto y, si no alcanza, una segunda ronda.
  for (let round = 0; picked.length < DIAGNOSTIC_SIZE; round++) {
    const row = ranked.map((list) => list[round]);
    if (!row[0]) break;
    picked.push(...row.slice(-(DIAGNOSTIC_SIZE - picked.length)));
  }
  return picked;
}

const rankQuestions = (concept: string, attempts: Map<string, number>) =>
  questions
    .filter((question) => question.concept === concept)
    .sort((a, b) => (attempts.get(a.id) ?? 0) - (attempts.get(b.id) ?? 0));

/** La pregunta menos respondida del concepto. */
const pickQuestion = (concept: string, attempts: Map<string, number>) => rankQuestions(concept, attempts)[0];

async function createQuiz(tx: Queryable, sessionId: string, { id, concept, question, options }: Question, position: number | null = null) {
  const activityId = await insertActivity(tx, sessionId, concept, "quiz", id, position);
  // Se copian solo los campos públicos: ni `answer` ni `feedback` salen de aquí.
  return { type: "quiz" as const, activityId, question, options: options.map(({ id, label }) => ({ id, label })) };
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
    "SELECT id, goal, goal_concept, language, minutes, declared_level FROM sessions WHERE id = $1 AND learner_id = $2",
    [sessionId, learnerId],
  );
  return session;
}

async function countAttempts(tx: Queryable, learnerId: string): Promise<Map<string, number>> {
  const rows = await tx.query<{ question_id: string; total: number }>(
    "SELECT question_id, CAST(COUNT(*) AS INTEGER) AS total FROM attempts WHERE learner_id = $1 GROUP BY question_id",
    [learnerId],
  );
  return new Map(rows.map(({ question_id, total }) => [question_id, total]));
}

type MasteryRow = { concept: string; score: number; evidence_count: number; last_reviewed_at: string };

async function readMastery(tx: Queryable, learnerId: string): Promise<Mastery[]> {
  return fillMastery(
    await tx.query<MasteryRow>("SELECT concept, score, evidence_count, last_reviewed_at FROM mastery WHERE learner_id = $1", [learnerId]),
  );
}

/** Un valor por concepto del grafo; sin intentos, `score` es null. */
function fillMastery(rows: MasteryRow[]): Mastery[] {
  return concepts.map(({ slug }) => {
    const row = rows.find(({ concept }) => concept === slug);
    const [score, evidenceCount] = [row?.score ?? null, row?.evidence_count ?? 0];
    return { concept: slug, score, evidenceCount, lastReviewedAt: row?.last_reviewed_at ?? null, status: masteryStatus(score, evidenceCount) };
  });
}

async function readEvidence(tx: Queryable, learnerId: string, limit: number): Promise<Evidence[]> {
  const rows = await tx.query<{ id: string; concept: string; question_id: string; result: AttemptResult; created_at: string }>(
    "SELECT id, concept, question_id, result, created_at FROM attempts WHERE learner_id = $1 ORDER BY created_at DESC LIMIT $2",
    [learnerId, limit],
  );
  return rows.map(({ id, concept, question_id, result, created_at }) => ({
    id,
    concept,
    activity: questionsById.get(question_id)?.question ?? conceptTitle(concept),
    result,
    createdAt: created_at,
  }));
}
