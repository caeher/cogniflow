"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription, Button, Progress } from "ues-ui";
import { isDemo, learningClient } from "@/lib/client";
import type { EventResult, LearningAction } from "@/lib/learning/contracts";
import type { Concept, DiagnosticQuestion } from "@/lib/learning/types";
import { useLocale } from "@/lib/i18n/client";
import { ActivityRenderer } from "./activity-renderer";

type Props = {
  sessionId: string;
  questions: DiagnosticQuestion[];
  concepts: Concept[];
  onFinish: (result?: EventResult) => void;
  onBack?: () => void;
};

export function Diagnostic({ sessionId, questions, concepts, onFinish, onBack }: Props) {
  const en = useLocale().locale === "en";
  const [index, setIndex] = useState(0);
  const [pending, setPending] = useState(false);
  const [skipError, setSkipError] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const latest = useRef<EventResult>(undefined);
  const { id, concept, question, options } = questions[index];
  const title = concepts.find(({ slug }) => slug === concept)?.title;
  const isLast = index === questions.length - 1;

  useEffect(() => heading.current?.focus(), [index]);

  async function answer(action: LearningAction) {
    setPending(true);
    try {
      const result = isDemo ? {} : await learningClient.sendEvent(sessionId, action);
      latest.current = result;
      if (isLast) onFinish(result);
      else setIndex(index + 1);
      return result;
    } finally {
      setPending(false);
    }
  }

  async function skip() {
    setPending(true);
    setSkipError(false);
    try {
      await learningClient.skipDiagnostic(sessionId);
      onFinish(latest.current);
    } catch {
      setSkipError(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-6">
      <header className="grid gap-3">
        <h1 ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">{en ? "Assessment" : "Diagnóstico"}</h1>
        <p className="text-sm text-muted-foreground">
          {en ? "Question" : "Pregunta"} {index + 1} {en ? "of" : "de"} {questions.length}{title && ` · ${title}`}
        </p>
        <Progress value={((index + 1) / questions.length) * 100} aria-label={en ? "Assessment progress" : "Avance del diagnóstico"} />
      </header>
      <ActivityRenderer
        key={id}
        block={{ type: "quiz", activityId: id, question, options }}
        onEvent={answer}
        quizControls={{ submitLabel: isLast ? (en ? "View my path" : "Ver mi ruta") : (en ? "Next" : "Siguiente"), disabled: pending }}
      />
      {skipError && <Alert variant="destructive"><AlertDescription>{en ? "Could not save the change. Please try again." : "No pudimos guardar el cambio. Inténtalo de nuevo."}</AlertDescription></Alert>}
      <div className="flex flex-wrap items-center gap-2">
        {index === 0 && onBack && <Button variant="outline" disabled={pending} onClick={onBack}>{en ? "Back" : "Anterior"}</Button>}
        <Button variant="ghost" className="sm:ml-auto" disabled={pending} onClick={() => void skip()}>
          {index > 0 ? (en ? "Skip remaining questions" : "Omitir preguntas restantes") : (en ? "Skip assessment" : "Omitir diagnóstico")}
        </Button>
      </div>
    </div>
  );
}
