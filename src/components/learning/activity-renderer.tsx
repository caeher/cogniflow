"use client";

import { Alert, AlertDescription } from "ues-ui";
import { DataChart } from "@/components/activities/chart";
import { Diagram } from "@/components/activities/diagram";
import { Explanation } from "@/components/activities/explanation";
import { Flashcard } from "@/components/activities/flashcard";
import { GradientSimulator } from "@/components/activities/gradient";
import { Quiz, type QuizControls } from "@/components/activities/quiz";
import type { OnLearningEvent } from "@/components/activities/types";
import { useLocale } from "@/lib/i18n/client";
import { blockSchema } from "@/lib/genui/schema";

type Props = { block: unknown; onEvent: OnLearningEvent; quizControls?: QuizControls };

/** Única puerta entre los datos generados y React: valida y monta solo tipos conocidos. */
export function ActivityRenderer({ block, onEvent, quizControls }: Props) {
  const en = useLocale().locale === "en";
  const parsed = blockSchema.safeParse(block);
  if (!parsed.success) {
    return (
      <Alert variant="warning">
        <AlertDescription>{en ? "Could not display this activity. You can continue with the rest of the session." : "No pudimos mostrar esta actividad. Puedes seguir con el resto de la sesión."}</AlertDescription>
      </Alert>
    );
  }
  switch (parsed.data.type) {
    case "explanation":
      return <Explanation block={parsed.data} />;
    case "quiz":
      return <Quiz block={parsed.data} onEvent={onEvent} {...quizControls} />;
    case "flashcard":
      return <Flashcard block={parsed.data} onEvent={onEvent} />;
    case "gradient":
      return <GradientSimulator block={parsed.data} onEvent={onEvent} />;
    case "chart":
      return <DataChart block={parsed.data} />;
    case "diagram":
      return <Diagram block={parsed.data} />;
  }
}
