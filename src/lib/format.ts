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

export const englishMasteryLabels: typeof masteryLabels = {
  unknown: { label: "No evidence", variant: "outline" },
  reinforce: { label: "Needs practice", variant: "warning" },
  practicing: { label: "Practicing", variant: "info" },
  provisional: { label: "Provisional mastery", variant: "success" },
};
export const englishResultLabels: typeof resultLabels = {
  correct: { label: "Correct", variant: "success" },
  correct_with_hint: { label: "Correct with hint", variant: "info" },
  incorrect: { label: "Needs practice", variant: "warning" },
};
export const formatLocalizedDate = (iso: string, language: "en" | "es") => new Intl.DateTimeFormat(language === "en" ? "en-US" : "es-SV", {
  day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/El_Salvador",
}).format(new Date(iso));
