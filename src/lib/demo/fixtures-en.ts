import type {
  DiagnosticQuestion,
  Evidence,
  Feedback,
  LearningSession,
  Mastery,
  MasteryStatus,
} from "@/lib/learning/types";

export { englishConcepts as concepts, prerequisites } from "@/lib/demo/graph-en";

/** Datos ficticios para la interfaz. No proceden de usuarios reales ni del motor de dominio. */

function mastery(rows: [string, number | null, number, string | null, MasteryStatus][]): Mastery[] {
  return rows.map(([concept, score, evidenceCount, lastReviewedAt, status]) => ({
    concept,
    score,
    evidenceCount,
    lastReviewedAt,
    status,
  }));
}

const masteryA = mastery([
  ["numeros", 0.88, 4, "2026-12-21T16:10:00Z", "provisional"],
  ["funciones", 0.83, 3, "2026-12-22T15:30:00Z", "provisional"],
  ["vectores", null, 0, null, "unknown"],
  ["pendiente", 0.45, 3, "2026-12-24T17:05:00Z", "reinforce"],
  ["perdida", null, 0, null, "unknown"],
  ["derivadas", null, 0, null, "unknown"],
  ["descenso", null, 0, null, "unknown"],
  ["tasa", null, 0, null, "unknown"],
]);

const masteryB = mastery([
  ["numeros", 0.92, 5, "2026-12-19T14:00:00Z", "provisional"],
  ["funciones", 0.88, 4, "2026-12-20T14:20:00Z", "provisional"],
  ["vectores", 0.65, 1, "2026-12-20T14:45:00Z", "practicing"],
  ["pendiente", 0.88, 4, "2026-12-22T18:00:00Z", "provisional"],
  ["perdida", 0.83, 3, "2026-12-23T18:15:00Z", "provisional"],
  ["derivadas", 0.83, 3, "2026-12-24T18:40:00Z", "provisional"],
  ["descenso", null, 0, null, "unknown"],
  ["tasa", null, 0, null, "unknown"],
]);

const goal = "Understand gradient descent";

export const demoSessions: LearningSession[] = [
  {
    id: "demo-a",
    title: "Profile A · starting with slope",
    goal,
    language: "en",
    demo: true,
    mastery: masteryA,
    plan: {
      nextConcept: "pendiente",
      reason:
        "We recommend slope because your recent answers show you need more practice, and derivatives depend on it.",
      steps: [
        { concept: "numeros", status: "done" },
        { concept: "funciones", status: "done" },
        { concept: "pendiente", status: "current" },
        { concept: "derivadas", status: "pending" },
        { concept: "perdida", status: "pending" },
        { concept: "descenso", status: "pending" },
      ],
    },
    messages: [
      { id: "a1", role: "user", text: "I want to understand gradient descent" },
      {
        id: "a2",
        role: "assistant",
        text: "We will get there. First, practice **slope**: gradient descent uses it at every step.",
        presentation: {
          version: 1,
          blocks: [
            {
              type: "explanation",
              markdown:
                "### Slope measures change\n\nIf *x* increases by 1 and the function rises by 2, the slope is **2**. If it falls by 2, the slope is **−2**.\n\n**Example.** A line passes through (1, 3) and (3, 7). It rises by 4 while x increases by 2.\n\n$$\nm = \\frac{\\Delta y}{\\Delta x} = \\frac{4}{2} = 2\n$$\n\nConsider: what is the slope of a horizontal line?",
            },
            {
              type: "diagram",
              title: "How to calculate slope",
              rows: [
                [{ id: "puntos", label: "Choose two points on the line" }],
                [{ id: "avance", label: "Calculate the change in x" }, { id: "altura", label: "Calculate the change in y" }],
                [{ id: "pendiente", label: "Divide the change in y by the change in x" }],
              ],
              edges: [
                { source: "puntos", target: "avance", label: null },
                { source: "puntos", target: "altura", label: null },
                { source: "avance", target: "pendiente", label: null },
                { source: "altura", target: "pendiente", label: null },
              ],
            },
            {
              type: "quiz",
              activityId: "demo-q-pendiente",
              question: "A line passes through (0, 1) and (2, 7). What is its slope?",
              options: [
                { id: "a", label: "2" },
                { id: "b", label: "3" },
                { id: "c", label: "6" },
              ],
            },
            {
              type: "flashcard",
              activityId: "demo-f-pendiente",
              front: "What does a negative slope indicate?",
              back: "The function decreases as x increases.",
            },
          ],
        },
      },
    ],
  },
  {
    id: "demo-b",
    title: "Profile B · directly to the goal",
    goal,
    language: "en",
    demo: true,
    mastery: masteryB,
    plan: {
      nextConcept: "descenso",
      reason:
        "You can start with gradient descent: you already have enough evidence in slope, derivatives, and the loss function.",
      steps: [
        { concept: "numeros", status: "done" },
        { concept: "funciones", status: "done" },
        { concept: "pendiente", status: "done" },
        { concept: "derivadas", status: "done" },
        { concept: "perdida", status: "done" },
        { concept: "descenso", status: "current" },
      ],
    },
    messages: [
      { id: "b1", role: "user", text: "I want to understand gradient descent" },
      {
        id: "b2",
        role: "assistant",
        text: "You have mastered the prerequisites, so let’s go straight to it. Try different learning rates and observe the path.",
        presentation: {
          version: 1,
          blocks: [
            {
              type: "explanation",
              markdown:
                "### Descending along the slope\n\nAt each step we subtract a fraction of the derivative:\n\n`new x = x − η · f′(x)`\n\nThe **learning rate** η determines the step size. For f(x) = x², the derivative is 2x.",
            },
            { type: "gradient", activityId: "demo-s-tasa", initialX: 4, learningRate: 0.15, iterations: 6 },
            {
              type: "chart",
              title: "Loss after 6 iterations, starting at x = 4",
              xLabel: "Learning rate (η)",
              yLabel: "Loss f(x)",
              labels: ["η = 0.05", "η = 0.15"],
              values: [4.52, 0.22],
            },
            {
              type: "quiz",
              activityId: "demo-q-tasa",
              question: "For f(x) = x² and a nonzero initial x, which rate converges to zero?",
              options: [
                { id: "a", label: "η = 0.15, because each step moves x closer to the minimum" },
                { id: "b", label: "η = 1, because the step is larger" },
                { id: "c", label: "η = 1.1, because it moves faster" },
              ],
            },
          ],
        },
      },
    ],
  },
];

/** Feedback fijo por opción. En producción lo decide el servidor. */
export const demoFeedback: Record<string, Record<string, Feedback>> = {
  "demo-q-pendiente": {
    a: { result: "incorrect", message: "2 is the change in x. Divide the rise of the line (6) by that change." },
    b: { result: "correct", message: "The line rises 6 while x increases by 2: 6 ÷ 2 = 3." },
    c: { result: "incorrect", message: "6 is the rise of the line. Divide it by the change in x (2)." },
  },
  "demo-q-tasa": {
    a: { result: "correct", message: "With 0 < η < 1, each step reduces the distance to the minimum." },
    b: { result: "incorrect", message: "With η = 1, x jumps between 4 and −4 without approaching the minimum." },
    c: { result: "incorrect", message: "With η > 1, each jump moves x farther from the minimum: it diverges." },
  },
};

export const demoDiagnostic: DiagnosticQuestion[] = [
  {
    id: "d-pendiente",
    concept: "pendiente",
    question: "A line rises 4 units when x increases by 2. What is its slope?",
    options: [
      { id: "a", label: "2" },
      { id: "b", label: "4" },
      { id: "c", label: "8" },
    ],
  },
  {
    id: "d-derivadas",
    concept: "derivadas",
    question: "What is the derivative of f(x) = x²?",
    options: [
      { id: "a", label: "x" },
      { id: "b", label: "2x" },
      { id: "c", label: "x³ ÷ 3" },
    ],
  },
  {
    id: "d-perdida",
    concept: "perdida",
    question: "What does a loss function measure?",
    options: [
      { id: "a", label: "Prediction error" },
      { id: "b", label: "Model size" },
      { id: "c", label: "The amount of data" },
    ],
  },
];

export const demoEvidence: Record<string, Evidence[]> = {
  "demo-a": [
    { id: "ea4", concept: "pendiente", activity: "Slope between two points", result: "incorrect", createdAt: "2026-12-24T17:05:00Z" },
    { id: "ea3", concept: "pendiente", activity: "Sign of the slope", result: "correct", createdAt: "2026-12-24T16:58:00Z" },
    { id: "ea2", concept: "pendiente", activity: "Slope on a graph", result: "incorrect", createdAt: "2026-12-24T16:50:00Z" },
    { id: "ea1", concept: "funciones", activity: "Evaluate f(x) = 2x + 1", result: "correct", createdAt: "2026-12-22T15:30:00Z" },
  ],
  "demo-b": [
    { id: "eb4", concept: "derivadas", activity: "Derivative of x²", result: "correct", createdAt: "2026-12-24T18:40:00Z" },
    { id: "eb3", concept: "perdida", activity: "Interpret squared error", result: "correct", createdAt: "2026-12-23T18:15:00Z" },
    { id: "eb2", concept: "pendiente", activity: "Slope between two points", result: "correct", createdAt: "2026-12-22T18:00:00Z" },
    { id: "eb1", concept: "vectores", activity: "Add two vectors", result: "correct", createdAt: "2026-12-20T14:45:00Z" },
  ],
};
