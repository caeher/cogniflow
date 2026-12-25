import type { EventResult, LearningAction } from "@/lib/learning/contracts";

/** Las actividades emiten acciones tipadas; no saben a dónde van. */
export type OnLearningEvent = (action: LearningAction) => Promise<EventResult>;
