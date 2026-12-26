import { BookOpen, ChartColumn, CircleHelp, Layers, SlidersHorizontal, Workflow, type LucideIcon } from "lucide-react";
import type { Block } from "./schema";

/** Catálogo cerrado de bloques. El montaje está en `components/learning/activity-renderer`. */
export const blockRegistry: Record<Block["type"], { label: string; icon: LucideIcon }> = {
  explanation: { label: "Explicación", icon: BookOpen },
  quiz: { label: "Pregunta", icon: CircleHelp },
  flashcard: { label: "Tarjeta de repaso", icon: Layers },
  gradient: { label: "Simulador", icon: SlidersHorizontal },
  chart: { label: "Gráfico", icon: ChartColumn },
  diagram: { label: "Diagrama", icon: Workflow },
};

/** Texto que identifica un bloque en listados. */
export const englishBlockLabels: Record<Block["type"], string> = { explanation: "Explanation", quiz: "Question", flashcard: "Flashcard", gradient: "Simulator", chart: "Chart", diagram: "Diagram" };

export function blockTitle(block: Block, en = false): string {
  switch (block.type) {
    case "quiz":
      return block.question;
    case "flashcard":
      return block.front;
    case "gradient":
      return en ? "Gradient descent on f(x) = x²" : "Descenso del gradiente en f(x) = x²";
    case "chart":
      return block.title ?? (en ? "Data comparison" : "Comparación de datos");
    case "diagram":
      return block.title;
    case "explanation":
      return en ? "Concept explanation" : "Explicación del concepto";
  }
}
