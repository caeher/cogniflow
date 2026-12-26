import "server-only";
import { createHash, randomInt } from "node:crypto";
import { z } from "zod";
import type { Queryable } from "@/lib/db";
import type { Block } from "@/lib/genui/schema";

/**
 * Preguntas privadas de CogniFlow. El banco original permite corregir actividades guardadas
 * antes de que el modelo empezara a generar las preguntas de cada sesión.
 */

type Option = { id: string; label: string; feedback: string };
export type Question = { id: string; concept: string; question: string; answer: string; options: Option[] };

// Formato privado del proveedor. Los identificadores y el orden público los asigna el servidor.
export const modelQuestionSchema = z.strictObject({
  question: z.string(),
  answerIndex: z.number(),
  options: z.array(z.strictObject({ label: z.string(), feedback: z.string() })),
});
export type ModelQuestion = z.infer<typeof modelQuestionSchema>;

const normalize = (text: string) => text.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
const choice = z.string().trim().min(1).max(300);
export const validModelQuestion = modelQuestionSchema.extend({
  question: choice,
  answerIndex: z.number().int().min(0),
  options: z.array(z.strictObject({ label: choice, feedback: z.string().trim().min(1).max(800) })).min(3).max(5),
}).refine(({ options, answerIndex }) =>
  answerIndex < options.length && new Set(options.map(({ label }) => normalize(label))).size === options.length,
);

export async function saveGeneratedQuestion(
  tx: Queryable,
  sessionId: string,
  concept: string,
  { question, options, answerIndex }: ModelQuestion,
): Promise<Question> {
  const id = createHash("sha256").update(JSON.stringify([sessionId, concept, normalize(question)])).digest("hex");
  const order = options.map((_, index) => index);
  for (let index = order.length - 1; index > 0; index--) {
    const swap = randomInt(index + 1);
    [order[index], order[swap]] = [order[swap], order[index]];
  }
  const content: Question = {
    id, concept, question,
    answer: String(order.indexOf(answerIndex)),
    options: order.map((source, index) => ({ ...options[source], id: String(index) })),
  };
  const [inserted] = await tx.query(
    "INSERT INTO generated_questions (id, session_id, content) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING RETURNING id",
    [id, sessionId, JSON.stringify(content)],
  );
  return inserted ? content : (await readQuestion(tx, sessionId, id))!;
}

export async function readQuestion(tx: Queryable, sessionId: string, id: string): Promise<Question | undefined> {
  const [row] = await tx.query<{ content: string }>(
    "SELECT content FROM generated_questions WHERE session_id = $1 AND id = $2",
    [sessionId, id],
  );
  return row ? JSON.parse(row.content) as Question : questionsById.get(id);
}

export function publicOptions({ options }: Question) {
  return options.map(({ id, label }) => ({ id, label }));
}

/** Cada opción es [texto, explicación]; la correcta se indica por posición. */
function question(id: string, text: string, correct: number, options: [string, string][]): Question {
  return {
    id,
    concept: id.split("-")[0],
    question: text,
    answer: "abcdef"[correct],
    options: options.map(([label, feedback], index) => ({ id: "abcdef"[index], label, feedback })),
  };
}

export const questions: Question[] = [
  question("numeros-1", "¿Cuánto es (−3)²?", 1, [
    ["−9", "El cuadrado multiplica −3 por sí mismo: (−3)·(−3). El producto de dos negativos es positivo."],
    ["9", "(−3)·(−3) = 9: el producto de dos negativos es positivo."],
    ["−6", "−6 es −3 multiplicado por 2. El cuadrado multiplica −3 por sí mismo."],
  ]),
  question("numeros-2", "¿Cuánto es 4 − 0.5 · 6?", 2, [
    ["21", "Has restado antes de multiplicar. La multiplicación va primero: 0.5 · 6 = 3."],
    ["7", "0.5 · 6 = 3, pero ese 3 se resta de 4, no se suma."],
    ["1", "Primero 0.5 · 6 = 3 y después 4 − 3 = 1."],
  ]),
  question("numeros-3", "¿Cuánto es 2 − (−5)?", 0, [
    ["7", "Restar un negativo equivale a sumar: 2 + 5 = 7."],
    ["−3", "−3 es 2 − 5. Aquí se resta −5, y eso equivale a sumar 5."],
    ["−7", "El resultado es positivo: restar −5 equivale a sumar 5."],
  ]),
  question("numeros-4", "¿Qué número está más cerca de 0?", 1, [
    ["−0.5", "Su distancia a 0 es 0.5, mayor que 0.2."],
    ["0.2", "Su distancia a 0 es 0.2, la menor de las tres."],
    ["−1", "Su distancia a 0 es 1, la mayor de las tres."],
  ]),

  question("funciones-1", "Si f(x) = 2x + 1, ¿cuánto vale f(3)?", 0, [
    ["7", "Se sustituye x por 3: 2·3 + 1 = 7."],
    ["6", "6 es 2·3. Falta sumar 1."],
    ["24", "2x significa 2 por x, no el número 23 formado al juntar cifras."],
  ]),
  question("funciones-2", "¿Qué debe cumplir una relación para ser una función?", 2, [
    ["Cada salida procede de una sola entrada", "Dos entradas pueden compartir salida: en x², tanto 2 como −2 dan 4."],
    ["Su gráfica es una recta", "Hay funciones curvas, como f(x) = x²."],
    ["Cada entrada tiene una única salida", "Esa es la definición: a cada entrada le corresponde exactamente una salida."],
  ]),
  question("funciones-3", "Si f(x) = x², ¿qué entradas dan f(x) = 9?", 1, [
    ["Solo 3", "También (−3)² = 9."],
    ["3 y −3", "3² = 9 y (−3)² = 9."],
    ["Solo 81", "81 es 9². Se busca un número cuyo cuadrado sea 9."],
  ]),
  question("funciones-4", "¿En qué valor de x alcanza f(x) = x² su mínimo?", 0, [
    ["x = 0", "Un cuadrado nunca es negativo, y en x = 0 vale 0."],
    ["x = 1", "f(1) = 1, mayor que f(0) = 0."],
    ["No tiene mínimo", "Lo tiene: ningún cuadrado baja de 0, y f(0) = 0."],
  ]),

  question("vectores-1", "¿Cuánto es (1, 2) + (3, −1)?", 1, [
    ["(4, 3)", "En la segunda componente se suma −1: 2 + (−1) = 1."],
    ["(4, 1)", "Se suma componente a componente: 1 + 3 = 4 y 2 − 1 = 1."],
    ["5", "La suma de dos vectores es otro vector, no un número."],
  ]),
  question("vectores-2", "¿Cuánto es 2 · (3, −1)?", 0, [
    ["(6, −2)", "El número multiplica cada componente."],
    ["(6, −1)", "Falta multiplicar la segunda componente."],
    ["(5, 1)", "Has sumado 2; hay que multiplicar cada componente por 2."],
  ]),
  question("vectores-3", "¿Cuál es la longitud del vector (3, 4)?", 2, [
    ["7", "La longitud no es la suma de las componentes: se usa el teorema de Pitágoras."],
    ["25", "25 es 3² + 4². Falta la raíz cuadrada."],
    ["5", "√(3² + 4²) = √25 = 5."],
  ]),
  question("vectores-4", "¿Qué vector tiene la dirección opuesta a (2, −1)?", 1, [
    ["(2, 1)", "Solo cambia el signo de una componente; hay que cambiar el de todas."],
    ["(−2, 1)", "Al multiplicar por −1 se cambia el signo de todas las componentes."],
    ["(−1, 2)", "Has intercambiado las componentes en vez de cambiar sus signos."],
  ]),

  question("pendiente-1", "Una recta sube 4 unidades cuando x avanza 2. ¿Cuál es su pendiente?", 0, [
    ["2", "Pendiente = lo que sube entre lo que avanza: 4 ÷ 2 = 2."],
    ["4", "4 es lo que sube. Falta dividirlo entre lo que avanza x."],
    ["8", "Has multiplicado; la pendiente divide lo que sube entre lo que avanza."],
  ]),
  question("pendiente-2", "Una recta pasa por (0, 1) y (2, 7). ¿Cuál es su pendiente?", 1, [
    ["2", "2 es lo que avanza x. Falta dividir lo que sube la recta (6) entre ese avance."],
    ["3", "La recta sube 6 mientras avanza 2: 6 ÷ 2 = 3."],
    ["6", "6 es lo que sube la recta. Falta dividirlo entre lo que avanza x (2)."],
  ]),
  question("pendiente-3", "¿Qué pendiente tiene una recta horizontal?", 2, [
    ["1", "Pendiente 1 significa subir una unidad por cada una que avanza x."],
    ["No está definida", "Eso ocurre con las rectas verticales."],
    ["0", "No sube ni baja al avanzar, así que su cambio es 0."],
  ]),
  question("pendiente-4", "Si la pendiente es negativa, ¿qué hace la función al aumentar x?", 1, [
    ["Sube", "Subir corresponde a una pendiente positiva."],
    ["Baja", "Una pendiente negativa indica que la función decrece al aumentar x."],
    ["Se mantiene", "Mantenerse corresponde a pendiente 0."],
  ]),

  question("perdida-1", "¿Qué mide una función de pérdida?", 0, [
    ["El error de las predicciones", "Resume en un número cuánto se alejan las predicciones de los valores reales."],
    ["El tamaño del modelo", "El tamaño es el número de parámetros, no el error."],
    ["La cantidad de datos", "La pérdida se calcula con los datos, pero no los cuenta."],
  ]),
  question("perdida-2", "El valor real es 5 y el modelo predice 3. ¿Cuál es el error cuadrático?", 2, [
    ["2", "2 es la diferencia. Falta elevarla al cuadrado."],
    ["−2", "El error cuadrático nunca es negativo: la diferencia se eleva al cuadrado."],
    ["4", "(5 − 3)² = 2² = 4."],
  ]),
  question("perdida-3", "Dos modelos se evalúan con los mismos datos y la misma pérdida. A obtiene 0.2 y B, 0.9. ¿Cuál se ajusta mejor a esos datos?", 0, [
    ["A", "A menor pérdida, menor error en esos datos."],
    ["B", "Una pérdida mayor indica más error, no mejor ajuste."],
    ["No se puede comparar", "Sí se puede: usan los mismos datos y la misma pérdida."],
  ]),
  question("perdida-4", "¿Cuándo vale 0 el error cuadrático medio?", 1, [
    ["Cuando los errores positivos y negativos se compensan", "Al elevar al cuadrado, los errores ya no se cancelan entre sí."],
    ["Cuando todas las predicciones son exactas", "Es una media de cuadrados: solo es 0 si todos los errores son 0."],
    ["Cuando el modelo no tiene parámetros", "La pérdida depende de las predicciones, no de cuántos parámetros haya."],
  ]),

  question("derivadas-1", "¿Cuál es la derivada de f(x) = x²?", 1, [
    ["x", "Falta el 2: el exponente baja multiplicando."],
    ["2x", "El exponente baja multiplicando y se reduce en 1: 2·x¹."],
    ["x³ ÷ 3", "Esa es una primitiva de x², el proceso inverso."],
  ]),
  question("derivadas-2", "Si f(x) = x², ¿qué pendiente tiene la curva en x = 3?", 2, [
    ["9", "9 es el valor f(3). La pendiente la da la derivada, 2x."],
    ["3", "3 es el valor de x. La derivada es 2x."],
    ["6", "f′(x) = 2x, así que f′(3) = 6."],
  ]),
  question("derivadas-3", "¿Cuál es la derivada de f(x) = 5?", 0, [
    ["0", "Una constante no cambia, así que su pendiente es 0 en todos los puntos."],
    ["5", "5 es el valor de la función, no su ritmo de cambio."],
    ["5x", "Esa función tiene derivada 5: es el proceso inverso."],
  ]),
  question("derivadas-4", "Si f′(2) = −4, ¿qué ocurre cerca de x = 2 al aumentar x?", 1, [
    ["La función crece", "Una derivada negativa indica que decrece."],
    ["La función decrece", "La derivada es la pendiente en ese punto, y es negativa."],
    ["La función vale −4", "−4 es la pendiente en x = 2, no el valor de la función."],
  ]),

  question("descenso-1", "¿Hacia dónde avanza el descenso del gradiente en cada paso?", 1, [
    ["En la dirección del gradiente", "El gradiente apunta hacia donde la función crece; hay que ir al revés."],
    ["En la dirección opuesta al gradiente", "El gradiente apunta hacia la subida, así que avanzar en contra reduce la función."],
    ["Siempre hacia x = 0", "Solo en funciones como x², cuyo mínimo está en 0."],
  ]),
  question("descenso-2", "Con f(x) = x², x = 4 y tasa 0.25, ¿cuánto vale x tras un paso?", 0, [
    ["2", "f′(4) = 8, así que x = 4 − 0.25·8 = 2."],
    ["6", "Has sumado el paso; el descenso lo resta."],
    ["3.75", "Has restado la tasa sin multiplicarla por la derivada, que es 8."],
  ]),
  question("descenso-3", "En un mínimo como el de f(x) = x², ¿cuánto vale el gradiente y qué hace el algoritmo?", 2, [
    ["Vale 1 y sigue avanzando", "En el mínimo la curva es horizontal: su pendiente no es 1."],
    ["Es máximo y da el paso más grande", "Es al revés: cerca del mínimo la pendiente se acerca a 0."],
    ["Vale 0 y deja de moverse", "Con derivada 0, el paso η·f′(x) también es 0."],
  ]),
  question("descenso-4", "Con f(x) = x² y x = −3, ¿hacia dónde se mueve x en el siguiente paso, con tasa 0.1?", 0, [
    ["Hacia la derecha, a −2.4", "f′(−3) = −6, así que x = −3 − 0.1·(−6) = −2.4."],
    ["Hacia la izquierda, a −3.6", "Has sumado η·f′(x) en vez de restarlo."],
    ["No se mueve", "La derivada en −3 es −6, distinta de 0, así que sí hay paso."],
  ]),

  question("tasa-1", "Con f(x) = x² y x inicial distinto de cero, ¿qué tasa converge a cero?", 0, [
    ["η = 0.15", "Con 0 < η < 1, cada paso reduce la distancia al mínimo."],
    ["η = 1", "Con η = 1, x salta entre x y −x sin acercarse al mínimo."],
    ["η = 1.1", "Con η > 1, cada salto aleja más a x del mínimo: diverge."],
  ]),
  question("tasa-2", "¿Qué suele pasar si la tasa de aprendizaje es demasiado pequeña?", 1, [
    ["El método diverge", "Divergir es el riesgo de una tasa demasiado grande."],
    ["Avanza, pero muy despacio", "Los pasos son diminutos y hacen falta muchas iteraciones."],
    ["Llega antes al mínimo", "Pasos más pequeños suponen más iteraciones, no menos."],
  ]),
  question("tasa-3", "La pérdida crece en cada iteración. ¿Qué conviene probar primero?", 2, [
    ["Aumentar la tasa", "Daría pasos aún más grandes y empeoraría la divergencia."],
    ["Hacer más iteraciones", "Si diverge, más iteraciones solo alejan más del mínimo."],
    ["Reducir la tasa", "Una pérdida creciente suele indicar pasos demasiado grandes."],
  ]),
  question("tasa-4", "Con f(x) = x² y η = 0.5, ¿cuántos pasos hacen falta desde x = 4 para llegar al mínimo?", 0, [
    ["1", "x = 4 − 0.5·8 = 0: llega en un solo paso."],
    ["4", "Cada paso resta η·2x. Con η = 0.5 resta x completo."],
    ["Nunca llega", "Con η = 0.5, el paso es exactamente x, así que llega a 0."],
  ]),
];

export const questionsById = new Map(questions.map((item) => [item.id, item]));

/** Lección de respaldo por concepto, para cuando no hay modelo o su respuesta no sirve. */
export const lessons: Record<string, { text: string; blocks: Block[] }> = {
  numeros: {
    text: "### Signos y orden de las operaciones\n\nPrimero van las potencias, luego los productos y al final las sumas y restas.\n\n**Ejemplo.** $5 - 2 \\cdot 3 = 5 - 6 = -1$.\n\nRestar un negativo equivale a sumar: $4 - (-2) = 6$.",
    blocks: [{ type: "flashcard", front: "¿Qué signo tiene el producto de dos números negativos?", back: "Positivo. Por ejemplo, (−2)·(−4) = 8." }],
  },
  funciones: {
    text: "### Una entrada, una salida\n\nUna función asigna a cada entrada exactamente una salida.\n\n**Ejemplo.** Si $f(x) = 3x - 2$, entonces $f(4) = 3 \\cdot 4 - 2 = 10$.\n\nDos entradas distintas sí pueden dar la misma salida.",
    blocks: [
      { type: "chart", title: "Valores de f(x) = x²", xLabel: "x", yLabel: "f(x)", labels: ["-3", "-2", "-1", "0", "1", "2", "3"], values: [9, 4, 1, 0, 1, 4, 9] },
      { type: "flashcard", front: "En f(x) = x², ¿qué tienen en común f(2) y f(−2)?", back: "Ambas valen 4: dos entradas pueden compartir salida." },
    ],
  },
  vectores: {
    text: "### Varias cantidades juntas\n\nUn vector agrupa números en orden. Se suman componente a componente.\n\n**Ejemplo.** $(2, 1) + (1, 4) = (3, 5)$.\n\nMultiplicar por un número escala todas las componentes: $3 \\cdot (2, 1) = (6, 3)$.",
    blocks: [{ type: "flashcard", front: "¿Cómo se calcula la longitud de (x, y)?", back: "Con Pitágoras: la raíz cuadrada de x² + y²." }],
  },
  pendiente: {
    text: "### La pendiente mide el cambio\n\nEs lo que sube la función dividido entre lo que avanza $x$:\n\n$$m = \\frac{y_2 - y_1}{x_2 - x_1}$$\n\n**Ejemplo.** Una recta pasa por $(1, 3)$ y $(3, 11)$. Sube 8 mientras avanza 2, así que su pendiente es $8 \\div 2 = 4$.",
    blocks: [{ type: "flashcard", front: "¿Qué indica una pendiente negativa?", back: "Que la función baja cuando x aumenta." }],
  },
  perdida: {
    text: "### Un número para el error\n\nLa función de pérdida resume cuánto se equivoca un modelo. Una habitual es el error cuadrático:\n\n$$(\\text{real} - \\text{predicho})^2$$\n\n**Ejemplo.** Si el valor real es 10 y el modelo predice 7, el error cuadrático es $3^2 = 9$.",
    blocks: [
      { type: "chart", title: "Error cuadrático según la diferencia", xLabel: "Diferencia", yLabel: "Error cuadrático", labels: ["0", "1", "2", "3"], values: [0, 1, 4, 9] },
      { type: "flashcard", front: "¿Por qué se eleva la diferencia al cuadrado?", back: "Para que los errores de signo contrario no se cancelen y los grandes pesen más." },
    ],
  },
  derivadas: {
    text: "### La pendiente en un punto\n\nEn una curva, la pendiente cambia de un punto a otro. La derivada $f'(x)$ da la pendiente en cada uno.\n\n**Ejemplo.** Si $f(x) = x^2$, entonces $f'(x) = 2x$. En $x = 1$ la pendiente es 2 y en $x = 5$ es 10.",
    blocks: [{ type: "flashcard", front: "¿Cuál es la derivada de x³?", back: "3x²: el exponente baja multiplicando y se reduce en 1." }],
  },
  descenso: {
    text: "### Bajar siguiendo la pendiente\n\nEn cada paso restamos una fracción de la derivada:\n\n$$x_{\\text{nuevo}} = x - \\eta \\cdot f'(x)$$\n\n**Ejemplo.** Con $f(x) = x^2$, $x = 5$ y $\\eta = 0.1$: $f'(5) = 10$, así que $x$ pasa a $5 - 1 = 4$.\n\nMueve los controles y observa la trayectoria.",
    blocks: [{ type: "gradient", initialX: 4, learningRate: 0.15, iterations: 6 }],
  },
  tasa: {
    text: "### El tamaño del paso\n\nLa tasa de aprendizaje $\\eta$ decide cuánto se avanza. Si es muy pequeña, el avance es lento; si es muy grande, el método puede oscilar o divergir.\n\nPrueba en el simulador con $\\eta = 0.05$, $\\eta = 1$ y $\\eta = 1.1$.",
    blocks: [
      { type: "gradient", initialX: 4, learningRate: 0.05, iterations: 10 },
      { type: "chart", title: "Pérdida tras 6 iteraciones, desde x = 4", xLabel: "Tasa de aprendizaje (η)", yLabel: "Pérdida f(x)", labels: ["η = 0.05", "η = 0.15"], values: [4.52, 0.22] },
    ],
  },
};

/** Palabras que relacionan un objetivo escrito a mano con un concepto. Gana la primera coincidencia. */
const keywords: [concept: string, pattern: RegExp][] = [
  ["tasa", /tasa de aprendizaje|learning rate/],
  ["descenso", /descenso|gradiente|gradient/],
  ["perdida", /perdida|\bloss\b|error cuadratico/],
  ["derivadas", /derivad|derivative/],
  ["pendiente", /pendiente|slope/],
  ["vectores", /vector/],
  ["funciones", /funcion|function/],
  ["numeros", /numero|aritmetica|operaciones|number|arithmetic/],
];

/** `null` si el objetivo no corresponde a ningún concepto del grafo. */
export function matchGoal(goal: string): string | null {
  const text = goal.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
  return keywords.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}
