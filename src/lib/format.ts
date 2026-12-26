import type { AttemptResult, MasteryStatus } from "@/lib/learning/types";

export const masteryLabels: Record<MasteryStatus, { label: string; variant: "outline" | "warning" | "info" | "success" }> = {
  unknown: { label: "Sin evidencia", variant: "outline" },
  reinforce: { label: "Reforzar", variant: "warning" },
  practicing: { label: "En práctica", variant: "info" },
  provisional: { label: "Dominio provisional", variant: "success" },
};

export const resultLabels: Record<AttemptResult, { label: string; variant: "success" | "info" | "warning" }> = {
  correct: { label: "Correcta", variant: "success" },
  correct_with_hint: { label: "Correcta con pista", variant: "info" },
  incorrect: { label: "Por reforzar", variant: "warning" },
};

export const formatScore = (score: number | null) => (score === null ? "—" : `${Math.round(score * 100)} %`);

// Zona fija: servidor y navegador deben producir el mismo texto.
const dateFormat = new Intl.DateTimeFormat("es-SV", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/El_Salvador",
});
export const formatDate = (iso: string) => dateFormat.format(new Date(iso));
