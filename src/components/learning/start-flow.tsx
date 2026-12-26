"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { AiSuggestions, Alert, AlertDescription, Button, Card, CardContent, PageHeader, SelectField, TextareaField } from "ues-ui";
import { translateError } from "@/lib/i18n/errors";
import { isDemo, learningClient, LearningClientError } from "@/lib/client";
import type { CreateSessionInput, CreateSessionResult } from "@/lib/learning/contracts";
import type { Concept, Language } from "@/lib/learning/types";
import { useLocale } from "@/lib/i18n/client";
import { LanguageToggle } from "@/components/layout/language-switcher";
import { Diagnostic } from "./diagnostic";

const suggestions = [
  "Quiero entender el descenso del gradiente",
  "¿Para qué sirve una derivada?",
  "¿Cómo elijo la tasa de aprendizaje?",
];

export function StartFlow({ concepts }: { concepts: Concept[] }) {
  const router = useRouter();
  const { locale } = useLocale();
  const en = locale === "en";
  const [goal, setGoal] = useState("");
  const [language, setLanguage] = useState<Language>();
  const [minutes, setMinutes] = useState("20");
  const [error, setError] = useState<string>();
  const [requestError, setRequestError] = useState<string>();
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [session, setSession] = useState<CreateSessionResult>();
  const request = useRef<{ key: string; id: string }>(undefined);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (status === "sending") return;
    if (goal.trim().length < 3) {
      setError(en ? "Enter what you want to learn." : "Escribe qué quieres aprender.");
      return;
    }
    setStatus("sending");
    try {
      const input: CreateSessionInput = {
        goal: goal.trim(),
        language: language ?? locale,
        minutes: Number(minutes) as CreateSessionInput["minutes"],
      };
      const key = JSON.stringify(input);
      if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
      const created = await learningClient.createSession({ ...input, sessionId: request.current.id });
      if (isDemo) {
        setSession(created);
        setStatus("idle");
      } else {
        router.push(`/learn/${created.sessionId}`);
        router.refresh();
      }
    } catch (error) {
      setRequestError(error instanceof LearningClientError ? translateError(error.message, locale) : (en ? "Could not create the session. Please try again." : "No pudimos crear la sesión. Inténtalo de nuevo."));
      setStatus("error");
    }
  }

  if (session) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-14">
        <Diagnostic
          sessionId={session.sessionId}
          questions={session.diagnostic}
          concepts={concepts}
          onFinish={() => router.push(`/learn/${session.sessionId}`)}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-8 sm:px-6 sm:py-14">
      <PageHeader
        title={en ? "What would you like to learn?" : "¿Qué quieres aprender?"}
        description={en ? "We will ask a few short questions to find your starting point and build a learning path." : "Haremos unas preguntas breves para encontrar tu punto de partida y armar una ruta desde ahí."}
      />
      <Card>
        <CardContent>
          <form onSubmit={submit} noValidate className="grid gap-5">
            <TextareaField
              label={en ? "Topic or goal" : "Tema u objetivo"}
              placeholder={en ? "For example: I want to understand gradient descent" : "Por ejemplo: quiero entender el descenso del gradiente"}
              rows={3}
              maxLength={500}
              required
              value={goal}
              error={error}
              onChange={(event) => {
                setGoal(event.target.value);
                setError(undefined);
              }}
            />
            {isDemo && <AiSuggestions
              items={en ? ["I want to understand gradient descent", "What is a derivative for?", "How do I choose the learning rate?"] : suggestions}
              onSelect={(text) => {
                setGoal(text);
                setError(undefined);
              }}
            />}
            <div className="grid gap-4 sm:grid-cols-2">
              <LanguageToggle
                label={en ? "Session language" : "Idioma de la sesión"}
                showLabel
                value={language ?? locale}
                onChange={setLanguage}
              />
              <SelectField
                label={en ? "Time available" : "Tiempo disponible"}
                options={[
                  { value: "10", label: en ? "10 minutes" : "10 minutos" },
                  { value: "20", label: en ? "20 minutes" : "20 minutos" },
                  { value: "40", label: en ? "40 minutes" : "40 minutos" },
                ]}
                value={minutes}
                onValueChange={setMinutes}
              />
            </div>
            {status === "error" && (
              <Alert variant="destructive">
                <AlertDescription>{requestError}</AlertDescription>
              </Alert>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Button type="submit" disabled={status === "sending"}>
                {status === "sending" ? (en ? "Preparing…" : "Preparando…") : (en ? "Start" : "Empezar")}
              </Button>
              {isDemo && (
                <p className="text-sm text-muted-foreground">{en ? "For now, the sample session for profile A always opens." : "Por ahora se abre siempre la sesión de ejemplo del perfil A."}</p>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
