"use client";

import { useState, type FormEvent } from "react";
import { Button, TextareaField } from "ues-ui";
import { topics } from "@/lib/demo/onboarding";
import { StepHeading } from "./step-heading";

const OTHER = "otro";
const options = [...topics, { id: OTHER, title: "Otro tema", description: "Escríbelo con tus palabras.", goal: "" }];

/** `goal` es el texto que recibe la sesión: el del tema elegido o el que escriba la persona. */
export type TopicAnswers = { topicId: string; custom: string; goal: string };

export function restoreTopic(goal = ""): TopicAnswers {
  const known = topics.find((topic) => topic.goal === goal);
  return { topicId: known?.id ?? (goal ? OTHER : ""), custom: known ? "" : goal, goal };
}

type Props = { name?: string; value: TopicAnswers; onChange: (value: TopicAnswers) => void; onNext: () => void };

export function TopicStep({ name, value, onChange, onNext }: Props) {
  const [error, setError] = useState<string>();
  const isOther = value.topicId === OTHER;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (value.goal.trim().length < 3) {
      setError("Escribe qué quieres estudiar.");
      return;
    }
    onNext();
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-6">
      <StepHeading
        title={name ? `Hola, ${name}. ¿Qué quieres estudiar?` : "¿Qué quieres estudiar?"}
        description="Elige un tema para empezar. Después podrás abrir sesiones sobre otros."
      />
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">Tema</legend>
        {options.map(({ id, title, description, goal }) => (
          <label
            key={id}
            className="cursor-pointer rounded-xl border bg-card p-4 transition-colors hover:border-border-strong has-checked:border-primary has-checked:bg-brand-subtle has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name="topic"
              value={id}
              checked={value.topicId === id}
              onChange={() => {
                onChange({ ...value, topicId: id, goal: id === OTHER ? value.custom : goal });
                setError(undefined);
              }}
              className="sr-only"
            />
            <span className="block font-medium">{title}</span>
            <span className="mt-1 block text-sm text-muted-foreground">{description}</span>
          </label>
        ))}
      </fieldset>
      {isOther && (
        <TextareaField
          label="¿Qué te gustaría aprender?"
          placeholder="Por ejemplo: cómo elegir la tasa de aprendizaje"
          rows={3}
          maxLength={500}
          required
          value={value.custom}
          error={error}
          onChange={(event) => {
            onChange({ topicId: OTHER, custom: event.target.value, goal: event.target.value.trim() });
            setError(undefined);
          }}
        />
      )}
      <div>
        <Button type="submit" disabled={!value.topicId}>
          Continuar
        </Button>
      </div>
    </form>
  );
}
