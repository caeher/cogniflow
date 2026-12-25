import { BookOpen, ChartColumn, CircleHelp, Layers, SlidersHorizontal, type LucideIcon } from "lucide-react";
import type { Block } from "./schema";

/** Catálogo cerrado de bloques. El montaje está en `components/learning/activity-renderer`. */
export const blockRegistry: Record<Block["type"], { label: string; icon: LucideIcon }> = {
  explanation: { label: "Explicación", icon: BookOpen },
  quiz: { label: "Pregunta", icon: CircleHelp },
  flashcard: { label: "Tarjeta de repaso", icon: Layers },
  gradient: { label: "Simulador", icon: SlidersHorizontal },
  chart: { label: "Gráfico", icon: ChartColumn },
};

/** Texto que identifica un bloque en listados. */
export function blockTitle(block: Block): string {
  switch (block.type) {
    case "quiz":
      return block.question;
    case "flashcard":
      return block.front;
    case "gradient":
      return "Descenso del gradiente en f(x) = x²";
    case "chart":
      return block.title ?? "Comparación de datos";
    case "explanation":
      return "Explicación del concepto";
  }
}
