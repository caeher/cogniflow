import type { Concept, Prerequisite } from "./types";

/** Grafo revisado a mano. Es público: las respuestas de las preguntas están en `questions.ts`. */

export const concepts: Concept[] = [
  { slug: "numeros", title: "Números y operaciones", description: "Operar con reales, potencias y signos." },
  { slug: "funciones", title: "Funciones", description: "Relacionar cada entrada con una única salida." },
  { slug: "vectores", title: "Vectores", description: "Representar varias cantidades como una sola." },
  { slug: "pendiente", title: "Pendiente", description: "Medir cuánto cambia una función al avanzar." },
  { slug: "perdida", title: "Función de pérdida", description: "Medir con un número el error de un modelo." },
  { slug: "derivadas", title: "Derivadas", description: "Obtener la pendiente en un punto exacto." },
  { slug: "descenso", title: "Descenso del gradiente", description: "Reducir la pérdida avanzando contra la pendiente." },
  { slug: "tasa", title: "Tasa de aprendizaje", description: "Elegir el tamaño de cada paso del descenso." },
];

export const prerequisites: Prerequisite[] = [
  { concept: "funciones", prerequisite: "numeros" },
  { concept: "vectores", prerequisite: "numeros" },
  { concept: "pendiente", prerequisite: "funciones" },
  { concept: "perdida", prerequisite: "funciones" },
  { concept: "derivadas", prerequisite: "pendiente" },
  { concept: "descenso", prerequisite: "derivadas" },
  { concept: "descenso", prerequisite: "perdida" },
  { concept: "tasa", prerequisite: "descenso" },
];

export const conceptTitle = (slug: string) => concepts.find((concept) => concept.slug === slug)?.title ?? slug;
