"use client";

import { useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle, Button, RadioGroupField } from "ues-ui";
import type { BlockOf } from "@/lib/genui/schema";
import type { Feedback } from "@/lib/learning/types";
import { useLocale } from "@/lib/i18n/client";
import { ActivityCard } from "./activity-card";
import type { OnLearningEvent } from "./types";

export type QuizControls = { submitLabel?: string; disabled?: boolean };
type Props = { block: BlockOf<"quiz">; onEvent: OnLearningEvent } & QuizControls;

export function Quiz({ block, onEvent, submitLabel, disabled }: Props) {
  const en = useLocale().locale === "en";
  const { activityId } = block;
  const [optionId, setOptionId] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "error" | "done">("idle");
  const [feedback, setFeedback] = useState<Feedback>();
  const sending = useRef(false);

  async function submit() {
    if (!activityId || !optionId || disabled || sending.current) return;
    sending.current = true;
    setStatus("sending");
    try {
      const result = await onEvent({ action: "quiz.submit", activityId, payload: { optionId, hintUsed: false } });
      setFeedback(result.feedback);
      setStatus("done");
    } catch {
      setStatus("error");
    } finally {
      sending.current = false;
    }
  }

  function reset() {
    setOptionId("");
    setFeedback(undefined);
    setStatus("idle");
  }

  const answered = status === "done";
  const correct = feedback && feedback.result !== "incorrect";

  return (
    <ActivityCard type="quiz" title={block.question} note={activityId ? undefined : (en ? "Unscored practice" : "Práctica sin puntuación")}>
      <RadioGroupField
        label={<span className="sr-only">{en ? "Answer options" : "Opciones de respuesta"}</span>}
        options={block.options.map((option) => ({
          value: option.id,
          label: <span className="leading-5">{option.label}</span>,
        }))}
        value={optionId}
        onValueChange={setOptionId}
        disabled={disabled || answered || status === "sending"}
      />
      <div aria-live="polite" className="empty:hidden">
        {answered && (
          <Alert variant={correct ? "success" : "warning"}>
            <AlertTitle>{feedback ? (correct ? (en ? "Correct" : "Correcto") : (en ? "Not yet" : "Todavía no")) : (en ? "Answer submitted" : "Respuesta enviada")}</AlertTitle>
            {feedback && <AlertDescription>{feedback.message}</AlertDescription>}
          </Alert>
        )}
        {status === "error" && (
          <Alert variant="destructive">
            <AlertDescription>{en ? "Could not submit your answer. Your selection is still here; please try again." : "No se pudo enviar tu respuesta. Sigue seleccionada: inténtalo de nuevo."}</AlertDescription>
          </Alert>
        )}
      </div>
      {activityId && (
        <div>
          {answered ? (
            // El segundo clic de un doble clic en «Comprobar» caería aquí y borraría el feedback.
            <Button variant="outline" onClick={(event) => event.detail <= 1 && reset()}>
              {en ? "Practice again" : "Practicar de nuevo"}
            </Button>
          ) : (
            <Button onClick={submit} disabled={disabled || !optionId || status === "sending"}>
              {status === "sending" ? (en ? "Sending…" : "Enviando…") : (submitLabel ?? (en ? "Check answer" : "Comprobar respuesta"))}
            </Button>
          )}
        </div>
      )}
    </ActivityCard>
  );
}
