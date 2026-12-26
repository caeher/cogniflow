import type { Presentation } from "@/lib/genui/schema";
import type { PageInfo } from "@/lib/pagination";

export type Language = "es" | "en";
export type MasteryStatus = "unknown" | "reinforce" | "practicing" | "provisional";
export type AttemptResult = "correct" | "correct_with_hint" | "incorrect";

export type Concept = { slug: string; title: string; description: string };
export type Prerequisite = { concept: string; prerequisite: string };
export type LearningGraph = { concepts: Concept[]; prerequisites: Prerequisite[] };

/** `score` es null hasta que exista al menos un intento evaluable. */
export type Mastery = {
  concept: string;
  score: number | null;
  evidenceCount: number;
  lastReviewedAt: string | null;
  status: MasteryStatus;
};

export type PlanStep = { concept: string; status: "done" | "current" | "pending" };
export type Plan = { nextConcept: string; reason: string; steps: PlanStep[] };

export type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  presentation?: Presentation;
  /** `curated`: material preparado de antemano, no generado por el modelo. */
  origin?: "model" | "curated";
};

export type LearningSession = {
  id: string;
  title: string;
  goal: string;
  language: Language;
  demo: boolean;
  messages: Message[];
  plan: Plan;
  mastery: Mastery[];
  graph?: LearningGraph;
  diagnostic?: DiagnosticQuestion[];
};

export type Evidence = {
  id: string;
  concept: string;
  activity: string;
  result: AttemptResult;
  createdAt: string;
};

export type Progress = { mastery: Mastery[]; evidence: Evidence[]; concepts?: Concept[] };
export type PaginatedProgress = Progress & { evidencePage: PageInfo };

export type SessionSummary = { id: string; title: string; createdAt: string | null };

/** Pregunta pública: sin respuesta correcta. */
export type DiagnosticQuestion = {
  id: string;
  concept: string;
  question: string;
  options: { id: string; label: string }[];
};

export type Feedback = { result: AttemptResult; message: string };
