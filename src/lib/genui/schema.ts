import { z } from "zod";

/** Contrato de presentación v1. Todo lo que genere el modelo se valida aquí antes de montarse. */

const id = z.string().min(1).max(64);
const shortText = z.string().trim().min(1).max(300);
const axisLabel = z.string().trim().min(1).max(60);

export const explanationBlock = z.strictObject({
  type: z.literal("explanation"),
  markdown: z.string().trim().min(1).max(4000),
});

/** Nunca incluye la respuesta correcta: esa se queda en el servidor. */
export const quizBlock = z
  .strictObject({
    type: z.literal("quiz"),
    activityId: id.optional(),
    question: shortText,
    options: z.array(z.strictObject({ id, label: shortText })).min(2).max(6),
  })
  .refine((quiz) => new Set(quiz.options.map((option) => option.id)).size === quiz.options.length, {
    message: "Los ids de las opciones deben ser únicos",
  });

export const flashcardBlock = z.strictObject({
  type: z.literal("flashcard"),
  activityId: id.optional(),
  front: shortText,
  back: z.string().trim().min(1).max(800),
});

export const GRADIENT_LIMITS = {
  initialX: { min: -5, max: 5 },
  learningRate: { min: 0.01, max: 1.2 },
  iterations: { min: 1, max: 30 },
} as const;

export const gradientBlock = z.strictObject({
  type: z.literal("gradient"),
  activityId: id.optional(),
  initialX: z.number().min(GRADIENT_LIMITS.initialX.min).max(GRADIENT_LIMITS.initialX.max),
  learningRate: z.number().min(GRADIENT_LIMITS.learningRate.min).max(GRADIENT_LIMITS.learningRate.max),
  iterations: z.number().int().min(GRADIENT_LIMITS.iterations.min).max(GRADIENT_LIMITS.iterations.max),
});

export const chartBlock = z
  .strictObject({
    type: z.literal("chart"),
    title: shortText.optional(),
    xLabel: axisLabel.optional(),
    yLabel: axisLabel.optional(),
    labels: z.array(axisLabel).min(1).max(100),
    values: z.array(z.number().min(-1e9).max(1e9)).min(1).max(100),
  })
  .refine((chart) => chart.labels.length === chart.values.length, {
    message: "labels y values deben tener la misma longitud",
  });

export const blockSchema = z.discriminatedUnion("type", [
  explanationBlock,
  quizBlock,
  flashcardBlock,
  gradientBlock,
  chartBlock,
]);

export const presentationSchema = z.strictObject({
  version: z.literal(1),
  blocks: z.array(blockSchema).min(1).max(8),
});

export type Block = z.infer<typeof blockSchema>;
export type BlockOf<T extends Block["type"]> = Extract<Block, { type: T }>;
export type Presentation = z.infer<typeof presentationSchema>;
