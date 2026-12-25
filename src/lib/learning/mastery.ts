import "server-only";
import type { AttemptResult, Mastery, MasteryStatus } from "./types";

const PRIOR = 0.5;
const outcome: Record<AttemptResult, number> = { correct: 1, correct_with_hint: 0.6, incorrect: 0 };

/**
 * Actualiza el dominio tras un intento evaluable.
 * Regla (guía, cap. 7): nuevo = 0.7 × anterior + 0.3 × resultado, partiendo de 0.5.
 * `isNewQuestion` evita contar dos veces como evidencia la misma pregunta.
 */
export function applyAttempt(current: Mastery, result: AttemptResult, isNewQuestion: boolean, at: string): Mastery {
  const score = 0.7 * (current.score ?? PRIOR) + 0.3 * outcome[result];
  const evidenceCount = current.evidenceCount + (isNewQuestion ? 1 : 0);
  return { ...current, score, evidenceCount, lastReviewedAt: at, status: masteryStatus(score, evidenceCount) };
}

/**
 * Estado según score y evidencia de preguntas distintas (guía, cap. 7):
 * sin intentos, desconocido; < 0.60, reforzar; ≥ 0.80 con 3 o más, dominio provisional.
 */
export function masteryStatus(score: number | null, evidenceCount: number): MasteryStatus {
  if (score === null || evidenceCount === 0) return "unknown";
  if (score < 0.6) return "reinforce";
  return score >= 0.8 && evidenceCount >= 3 ? "provisional" : "practicing";
}
