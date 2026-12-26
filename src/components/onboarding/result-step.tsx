"use client";

import { Alert, AlertDescription, Button, Card, CardContent, DescriptionList, Stepper } from "ues-ui";
import { ActivityRenderer } from "@/components/learning/activity-renderer";
import { isDemo } from "@/lib/client";
import { useLocale } from "@/lib/i18n/client";
import { levels, englishLevels } from "@/lib/demo/onboarding";
import type { BlockOf } from "@/lib/genui/schema";
import type { Concept, Plan } from "@/lib/learning/types";
import { StepHeading } from "./step-heading";

type Props = {
  goal: string;
  level: string;
  concepts: Concept[];
  plan: Plan | null;
  introduction?: BlockOf<"explanation">;
  status: "idle" | "saving" | "error";
  onFinish: () => void;
};

const stepStatus = { done: "complete", current: "current", pending: "upcoming" } as const;

export function ResultStep({ goal, level, concepts, plan, introduction, status, onFinish }: Props) {
  const en = useLocale().locale === "en";
  const title = (slug: string) => concepts.find((concept) => concept.slug === slug)?.title ?? slug;

  return (
    <div className="grid gap-6">
      <StepHeading
        title={plan ? (en ? `You will start with: ${title(plan.nextConcept)}` : `Empezarás por: ${title(plan.nextConcept)}`) : (en ? "Ready to start" : "Todo listo para empezar")}
        description={en ? "Your path will change as you answer." : "Tu ruta irá cambiando según cómo respondas."}
      />
      {introduction && <ActivityRenderer block={introduction} onEvent={async () => ({})} />}
      <DescriptionList
        columns={1}
        items={[
          { term: en ? "Goal" : "Objetivo", description: goal },
          { term: en ? "Your stated level" : "Nivel que indicaste", description: (en ? englishLevels : levels).find(({ value }) => value === level)?.label },
        ]}
      />
      {plan && (
        <>
          <Card>
            <CardContent>
              <Stepper steps={plan.steps.map(({ concept, status }) => ({ label: title(concept), status: stepStatus[status] }))} />
            </CardContent>
          </Card>
          <p className="text-sm text-muted-foreground">
            {isDemo ? (en ? "Example path: it is the same for every topic, level, and answer." : "Ruta de ejemplo: es la misma para cualquier tema, nivel o respuesta.") : plan.reason}
          </p>
        </>
      )}
      {status === "error" && <Alert variant="destructive"><AlertDescription>{en ? "Could not save your progress. Please try again." : "No pudimos guardar tu avance. Inténtalo de nuevo."}</AlertDescription></Alert>}
      <div>
        <Button onClick={onFinish} disabled={status === "saving"}>{status === "saving" ? (en ? "Saving…" : "Guardando…") : (en ? "Start learning" : "Empezar a aprender")}</Button>
      </div>
    </div>
  );
}
