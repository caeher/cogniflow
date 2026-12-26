import type {
  DiagnosticQuestion,
  Evidence,
  Feedback,
  LearningSession,
  Mastery,
  MasteryStatus,
} from "@/lib/learning/types";

export { concepts, prerequisites } from "@/lib/learning/graph";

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

const goal = "Comprender el descenso del gradiente";

export const demoSessions: LearningSession[] = [
  {
    id: "demo-a",
    title: "Perfil A · desde la pendiente",
    goal,
    language: "es",
    demo: true,
    mastery: masteryA,
    plan: {
      nextConcept: "pendiente",
      reason:
        "Recomendamos la pendiente porque tus últimas respuestas muestran que aún necesitas practicarla, y las derivadas dependen de ella.",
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
      { id: "a1", role: "user", text: "Quiero entender el descenso del gradiente" },
      {
        id: "a2",
        role: "assistant",
        text: "Llegaremos ahí. Antes conviene reforzar la **pendiente**: el descenso del gradiente la usa en cada paso.",
        presentation: {
          version: 1,
          blocks: [
            {
              type: "explanation",
              markdown:
                "### La pendiente mide el cambio\n\nSi avanzas 1 unidad en *x* y la función sube 2, la pendiente es **2**. Si baja 2, es **−2**.\n\n**Ejemplo.** Una recta pasa por (1, 3) y (3, 7). Sube 4 mientras avanza 2.\n\n$$\nm = \\frac{\\Delta y}{\\Delta x} = \\frac{4}{2} = 2\n$$\n\nPara pensar: ¿qué pendiente tiene una recta horizontal?",
            },
            {
              type: "diagram",
              title: "Cómo calcular la pendiente",
              rows: [
                [{ id: "puntos", label: "Elige dos puntos de la recta" }],
                [{ id: "avance", label: "Calcula el cambio en x" }, { id: "altura", label: "Calcula el cambio en y" }],
                [{ id: "pendiente", label: "Divide el cambio en y por el cambio en x" }],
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
              question: "Una recta pasa por (0, 1) y (2, 7). ¿Cuál es su pendiente?",
              options: [
                { id: "a", label: "2" },
                { id: "b", label: "3" },
                { id: "c", label: "6" },
              ],
            },
            {
              type: "flashcard",
              activityId: "demo-f-pendiente",
              front: "¿Qué indica una pendiente negativa?",
              back: "Que la función baja cuando x aumenta.",
            },
          ],
        },
      },
    ],
  },
  {
    id: "demo-b",
    title: "Perfil B · directo al objetivo",
    goal,
    language: "es",
    demo: true,
    mastery: masteryB,
    plan: {
      nextConcept: "descenso",
      reason:
        "Puedes empezar con el descenso del gradiente: ya tienes evidencia suficiente en pendiente, derivadas y función de pérdida.",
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
      { id: "b1", role: "user", text: "Quiero entender el descenso del gradiente" },
      {
        id: "b2",
        role: "assistant",
        text: "Ya dominas lo necesario, así que vamos directo. Prueba distintas tasas de aprendizaje y observa la trayectoria.",
        presentation: {
          version: 1,
          blocks: [
            {
              type: "explanation",
              markdown:
                "### Bajar siguiendo la pendiente\n\nEn cada paso restamos una fracción de la derivada:\n\n`x nuevo = x − η · f′(x)`\n\nLa **tasa de aprendizaje** η decide el tamaño del paso. Para f(x) = x², la derivada es 2x.",
            },
            { type: "gradient", activityId: "demo-s-tasa", initialX: 4, learningRate: 0.15, iterations: 6 },
            {
              type: "chart",
              title: "Pérdida tras 6 iteraciones, desde x = 4",
              xLabel: "Tasa de aprendizaje (η)",
              yLabel: "Pérdida f(x)",
              labels: ["η = 0.05", "η = 0.15"],
              values: [4.52, 0.22],
            },
            {
              type: "quiz",
              activityId: "demo-q-tasa",
              question: "Con f(x) = x² y x inicial distinto de cero, ¿qué tasa converge a cero?",
              options: [
                { id: "a", label: "η = 0.15, porque cada paso acerca x al mínimo" },
                { id: "b", label: "η = 1, porque el paso es más grande" },
                { id: "c", label: "η = 1.1, porque avanza más rápido" },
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
    a: { result: "incorrect", message: "2 es lo que avanza x. Falta dividir lo que sube la recta (6) entre ese avance." },
    b: { result: "correct", message: "La recta sube 6 mientras avanza 2: 6 ÷ 2 = 3." },
    c: { result: "incorrect", message: "6 es lo que sube la recta. Falta dividirlo entre lo que avanza x (2)." },
  },
  "demo-q-tasa": {
    a: { result: "correct", message: "Con 0 < η < 1, cada paso reduce la distancia al mínimo." },
    b: { result: "incorrect", message: "Con η = 1, x salta entre 4 y −4 sin acercarse al mínimo." },
    c: { result: "incorrect", message: "Con η > 1, cada salto aleja más a x del mínimo: diverge." },
  },
};

export const demoDiagnostic: DiagnosticQuestion[] = [
  {
    id: "d-pendiente",
    concept: "pendiente",
    question: "Una recta sube 4 unidades cuando x avanza 2. ¿Cuál es su pendiente?",
    options: [
      { id: "a", label: "2" },
      { id: "b", label: "4" },
      { id: "c", label: "8" },
    ],
  },
  {
    id: "d-derivadas",
    concept: "derivadas",
    question: "¿Cuál es la derivada de f(x) = x²?",
    options: [
      { id: "a", label: "x" },
      { id: "b", label: "2x" },
      { id: "c", label: "x³ ÷ 3" },
    ],
  },
  {
    id: "d-perdida",
    concept: "perdida",
    question: "¿Qué mide una función de pérdida?",
    options: [
      { id: "a", label: "El error de las predicciones" },
      { id: "b", label: "El tamaño del modelo" },
      { id: "c", label: "La cantidad de datos" },
    ],
  },
];

export const demoEvidence: Record<string, Evidence[]> = {
  "demo-a": [
    { id: "ea4", concept: "pendiente", activity: "Pendiente entre dos puntos", result: "incorrect", createdAt: "2026-12-24T17:05:00Z" },
    { id: "ea3", concept: "pendiente", activity: "Signo de la pendiente", result: "correct", createdAt: "2026-12-24T16:58:00Z" },
    { id: "ea2", concept: "pendiente", activity: "Pendiente en una gráfica", result: "incorrect", createdAt: "2026-12-24T16:50:00Z" },
    { id: "ea1", concept: "funciones", activity: "Evaluar f(x) = 2x + 1", result: "correct", createdAt: "2026-12-22T15:30:00Z" },
  ],
  "demo-b": [
    { id: "eb4", concept: "derivadas", activity: "Derivada de x²", result: "correct", createdAt: "2026-12-24T18:40:00Z" },
    { id: "eb3", concept: "perdida", activity: "Interpretar el error cuadrático", result: "correct", createdAt: "2026-12-23T18:15:00Z" },
    { id: "eb2", concept: "pendiente", activity: "Pendiente entre dos puntos", result: "correct", createdAt: "2026-12-22T18:00:00Z" },
    { id: "eb1", concept: "vectores", activity: "Sumar dos vectores", result: "correct", createdAt: "2026-12-20T14:45:00Z" },
  ],
};
