"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription, Button, Card, CardContent, Progress, RadioGroupField } from "ues-ui";
import { isDemo, learningClient } from "@/lib/client";
import type { Concept, DiagnosticQuestion, Plan } from "@/lib/learning/types";

type Props = {
  sessionId: string;
  questions: DiagnosticQuestion[];
  concepts: Concept[];
  /** Recibe la ruta recalculada, si se envió alguna respuesta. */
  onFinish: (plan?: Plan) => void;
  onBack?: () => void;
};

/** Recorre las preguntas iniciales y las envía juntas al terminar. En modo demo no se evalúan. */
export function Diagnostic({ sessionId, questions, concepts, onFinish, onBack }: Props) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const heading = useRef<HTMLHeadingElement>(null);
  const question = questions[index];
  const isLast = index === questions.length - 1;

  useEffect(() => heading.current?.focus(), [index]);

  async function submit() {
    if (isDemo) return onFinish();
    setStatus("sending");
    try {
      let plan: Plan | undefined;
      // En orden: cada respuesta parte del dominio anterior. Repetir un envío no puntúa dos veces.
      for (const { id } of questions) {
        const payload = { optionId: answers[id], hintUsed: false };
        plan = (await learningClient.sendEvent(sessionId, { action: "quiz.submit", activityId: id, payload })).nextPlan;
      }
      onFinish(plan);
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="grid gap-6">
      <header className="grid gap-3">
        <p className="text-sm text-muted-foreground">
          Pregunta {index + 1} de {questions.length} · {concepts.find(({ slug }) => slug === question.concept)?.title}
        </p>
        <Progress value={((index + 1) / questions.length) * 100} aria-label="Avance del diagnóstico" />
      </header>
      <Card>
        <CardContent className="grid gap-5">
          <h1 ref={heading} tabIndex={-1} className="text-lg leading-snug font-semibold outline-none">
            {question.question}
          </h1>
          <RadioGroupField
            key={question.id}
            label={<span className="sr-only">Opciones de respuesta</span>}
            options={question.options.map(({ id, label }) => ({ value: id, label: <span className="leading-5">{label}</span> }))}
            value={answers[question.id] ?? ""}
            onValueChange={(value) => setAnswers({ ...answers, [question.id]: value })}
            disabled={status === "sending"}
          />
          {status === "error" && (
            <Alert variant="destructive">
              <AlertDescription>No pudimos enviar tus respuestas. Siguen aquí: inténtalo de nuevo.</AlertDescription>
            </Alert>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              disabled={!answers[question.id] || status === "sending"}
              onClick={() => (isLast ? void submit() : setIndex(index + 1))}
            >
              {status === "sending" ? "Enviando…" : isLast ? "Ver mi ruta" : "Siguiente"}
            </Button>
            {(index > 0 || onBack) && (
              <Button variant="outline" disabled={status === "sending"} onClick={() => (index > 0 ? setIndex(index - 1) : onBack?.())}>
                Anterior
              </Button>
            )}
            <Button variant="ghost" className="sm:ml-auto" disabled={status === "sending"} onClick={() => onFinish()}>
              Omitir diagnóstico
            </Button>
          </div>
        </CardContent>
      </Card>
      <p className="text-sm text-muted-foreground">
        {isDemo
          ? "Estas respuestas todavía no se evalúan ni cambian la ruta de ejemplo."
          : "Si lo omites, empezaremos sin asumir lo que sabes."}
      </p>
    </div>
  );
}
