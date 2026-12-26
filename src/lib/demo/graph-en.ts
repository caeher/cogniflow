import { prerequisites } from "@/lib/learning/graph";
import type { Concept } from "@/lib/learning/types";
export { prerequisites };
export const englishConcepts: Concept[] = [
  { slug: "numeros", title: "Numbers and operations", description: "Work with real numbers, powers, and signs." },
  { slug: "funciones", title: "Functions", description: "Relate each input to a single output." },
  { slug: "vectores", title: "Vectors", description: "Represent several quantities as one." },
  { slug: "pendiente", title: "Slope", description: "Measure how much a function changes as you move along it." },
  { slug: "perdida", title: "Loss function", description: "Measure a model's error with a number." },
  { slug: "derivadas", title: "Derivatives", description: "Find the slope at a specific point." },
  { slug: "descenso", title: "Gradient descent", description: "Reduce loss by moving against the slope." },
  { slug: "tasa", title: "Learning rate", description: "Choose the size of each descent step." },
];
