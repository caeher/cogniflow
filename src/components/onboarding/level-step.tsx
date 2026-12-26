"use client";

import { useState, type FormEvent } from "react";
import { Alert, AlertDescription, Button, RadioGroupField, ToggleGroupField } from "ues-ui";
import { LearningClientError } from "@/lib/client";
import { useLocale } from "@/lib/i18n/client";
import { translateError } from "@/lib/i18n/errors";
import { levels, englishLevels } from "@/lib/demo/onboarding";
import { StepHeading } from "./step-heading";

export type LevelAnswers = { level: string; minutes: string };

type Props = {
  value: LevelAnswers;
  onChange: (value: LevelAnswers) => void;
  onBack: () => void;
  onNext: () => Promise<void>;
};

export function LevelStep({ value, onChange, onBack, onNext }: Props) {
  const { locale } = useLocale();
  const en = locale === "en";
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    try {
      await onNext();
    } catch (error) {
      setErrorMessage(error instanceof LearningClientError
        ? translateError(error.message, locale)
        : (en ? "Could not prepare the questions. Your answers are still here. Please try again." : "No pudimos preparar las preguntas. Tus respuestas siguen aquí. Inténtalo de nuevo."));
      setStatus("error");
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-6">
      <StepHeading title={en ? "How much do you know about the topic?" : "¿Cuánto sabes del tema?"} description={en ? "A rough idea is enough. We will follow up with a few questions." : "Una idea aproximada basta. Luego la contrastamos con unas preguntas."} />
      <RadioGroupField
        label={en ? "Your level" : "Tu nivel"}
        options={en ? englishLevels : levels}
        value={value.level}
        onValueChange={(level) => onChange({ ...value, level })}
      />
      <ToggleGroupField
        label={en ? "Time per session" : "Tiempo por sesión"}
        options={[
          { value: "10", label: "10 min" },
          { value: "20", label: "20 min" },
          { value: "40", label: "40 min" },
        ]}
        value={value.minutes}
        // Pulsar la opción activa la vacía; siempre debe quedar una.
        onValueChange={(minutes) => typeof minutes === "string" && minutes && onChange({ ...value, minutes })}
      />
      {status === "error" && (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!value.level || status === "sending"}>
          {status === "sending" ? (en ? "Preparing…" : "Preparando…") : (en ? "Go to questions" : "Ir a las preguntas")}
        </Button>
        <Button type="button" variant="outline" disabled={status === "sending"} onClick={onBack}>
          {en ? "Back" : "Anterior"}
        </Button>
      </div>
    </form>
  );
}
