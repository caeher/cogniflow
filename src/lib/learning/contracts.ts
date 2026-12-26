import { z } from "zod";
import { gradientBlock } from "@/lib/genui/schema";
import type { Block, BlockOf } from "@/lib/genui/schema";
import type { Concept, DiagnosticQuestion, Feedback, Mastery, Message, Plan } from "./types";

/** Entradas y salidas de `/api/learning/*`, compartidas por cliente y servidor. */

export const declaredLevel = z.enum(["cero", "basico", "intermedio", "avanzado"]);
export type DeclaredLevel = z.infer<typeof declaredLevel>;

export const createSessionInput = z.strictObject({
  goal: z.string().trim().min(3).max(500),
  language: z.enum(["es", "en"]),
  /** Minutos que el estudiante tiene disponibles hoy. */
  minutes: z.union([z.literal(10), z.literal(20), z.literal(40)]).optional(),
  onboarding: z.strictObject({ level: declaredLevel }).optional(),
  sessionId: z.uuid().optional(),
});
export type CreateSessionInput = z.infer<typeof createSessionInput>;
export type CreateSessionResult = {
  sessionId: string;
  diagnostic: DiagnosticQuestion[];
  plan?: Plan;
  concepts?: Concept[];
  introduction?: BlockOf<"explanation">;
};
export type OnboardingDraft = CreateSessionResult & {
  goal: string;
  language: CreateSessionInput["language"];
  minutes: number | null;
  level: DeclaredLevel;
};

/**
 * Pide un turno del tutor. Con `text` responde a un mensaje; sin él, prepara la siguiente actividad.
 * `turnId` lo genera el cliente: repetirlo devuelve el mismo turno en vez de generar otro.
 */
export const turnInput = z.strictObject({
  sessionId: z.uuid(),
  turnId: z.uuid(),
  text: z.string().trim().min(1).max(2000).optional(),
});
export type TurnInput = z.infer<typeof turnInput>;

export type TurnResult = { message: Message; plan?: Plan; mastery?: Mastery[] };

/** Una línea JSON por evento en la respuesta de `POST /turns`. `done` sustituye a todo lo anterior. */
export type TurnEvent =
  | { type: "text"; delta: string }
  | { type: "block"; block: Block }
  | { type: "reset" }
  | ({ type: "done" } & TurnResult)
  | { type: "error"; error: string };

const activityId = z.string().min(1).max(64);

/** Lista cerrada de acciones que puede emitir la interfaz. */
export const learningActionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("quiz.submit"),
    activityId,
    payload: z.strictObject({ optionId: z.string().min(1).max(64), hintUsed: z.boolean() }),
  }),
  z.strictObject({ action: z.literal("flashcard.reveal"), activityId, payload: z.strictObject({}) }),
  z.strictObject({
    action: z.literal("simulator.complete"),
    activityId,
    payload: gradientBlock.pick({ initialX: true, learningRate: true, iterations: true }),
  }),
]);
export type LearningAction = z.infer<typeof learningActionSchema>;

/** `eventId` lo genera el cliente y garantiza la idempotencia en el servidor. */
export const eventInput = z.intersection(
  z.object({ eventId: z.uuid(), sessionId: z.uuid() }),
  z.preprocess((value) => {
    if (typeof value !== "object" || value === null) return value;
    const { eventId: _eventId, sessionId: _sessionId, ...action } = value as Record<string, unknown>;
    return action;
  }, learningActionSchema),
);
export type EventInput = LearningAction & { eventId: string; sessionId: string };

export type EventResult = {
  feedback?: Feedback;
  mastery?: Mastery[];
  nextPlan?: Plan;
};
