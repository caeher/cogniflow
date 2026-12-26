"use client";

import { useState, type FormEvent } from "react";
import { Button, TextareaField } from "ues-ui";
import { isDemo } from "@/lib/client";
import { useLocale } from "@/lib/i18n/client";
import { topics, englishTopics } from "@/lib/demo/onboarding";
import { StepHeading } from "./step-heading";

const OTHER = "otro";
const options = [...topics, { id: OTHER, title: "Otro tema", description: "Escríbelo con tus palabras.", goal: "" }];

/** `goal` es el texto que recibe la sesión: el del tema elegido o el que escriba la persona. */
export type TopicAnswers = { topicId: string; custom: string; goal: string };

export function restoreTopic(goal = ""): TopicAnswers {
  const known = isDemo ? [...topics, ...englishTopics].find((topic) => topic.goal === goal) : undefined;
  return { topicId: known?.id ?? (goal ? OTHER : ""), custom: known ? "" : goal, goal };
}

type Props = { name?: string; value: TopicAnswers; onChange: (value: TopicAnswers) => void; onNext: () => void };

export function TopicStep({ name, value, onChange, onNext }: Props) {
  const en = useLocale().locale === "en";
  const displayedOptions = en ? [...englishTopics, { id: OTHER, title: "Another topic", description: "Describe it in your own words.", goal: "" }] : options;
  const [error, setError] = useState<string>();
  const isOther = !isDemo || value.topicId === OTHER;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (value.goal.trim().length < 3) {
      setError(en ? "Enter what you want to study." : "Escribe qué quieres estudiar.");
      return;
    }
    onNext();
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-6">
      <StepHeading
        title={en ? (name ? `Hello, ${name}. What would you like to study?` : "What would you like to study?") : (name ? `Hola, ${name}. ¿Qué quieres estudiar?` : "¿Qué quieres estudiar?")}
        description={en ? (isDemo ? "Choose a topic to get started." : "Describe what you want to learn. We will prepare your assessment and path around your goal.") : (isDemo ? "Elige un tema para empezar." : "Describe qué quieres aprender. Con tu objetivo prepararemos el diagnóstico y la ruta.")}
      />
      {isDemo && <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">{en ? "Topic" : "Tema"}</legend>
        {displayedOptions.map(({ id, title, description, goal }) => (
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
      </fieldset>}
      {isOther && (
        <TextareaField
          label={en ? "What would you like to learn?" : "¿Qué te gustaría aprender?"}
          placeholder={en ? "For example, I want to write SQL queries to analyze sales" : "Por ejemplo, quiero escribir consultas SQL para analizar ventas"}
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
        <Button type="submit" disabled={isDemo && !value.topicId}>
          {en ? "Continue" : "Continuar"}
        </Button>
      </div>
    </form>
  );
}
