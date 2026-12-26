"use client";

import { useState } from "react";
import { AiPlan, Badge, Button, Tabs, TabsContent, TabsList, TabsTrigger } from "ues-ui";
import { PaginationControls } from "@/components/pagination-controls";
import { masteryLabels, englishMasteryLabels } from "@/lib/format";
import { blockRegistry, blockTitle, englishBlockLabels } from "@/lib/genui/registry";
import type { Concept, Mastery, Message, Plan } from "@/lib/learning/types";
import { pageInfo } from "@/lib/pagination";
import { useLocale } from "@/lib/i18n/client";
import { usePreferences } from "@/lib/preferences";
import { blockAnchor } from "./chat";

type Props = {
  concepts: Concept[];
  plan: Plan;
  mastery: Mastery[];
  messages: Message[];
  onQuestion: (conceptTitle: string) => void;
  onNavigate: () => void;
};

export function SessionPanel({ concepts, plan, mastery, messages, onQuestion, onNavigate }: Props) {
  const en = useLocale().locale === "en";
  const { showReasons } = usePreferences();
  const [activityPage, setActivityPage] = useState(1);
  const concept = (slug: string) => concepts.find((item) => item.slug === slug);
  const statusOf = (slug: string) => (en ? englishMasteryLabels : masteryLabels)[mastery.find((item) => item.concept === slug)?.status ?? "unknown"];
  const next = concept(plan.nextConcept);
  const activities = messages.flatMap((message) =>
    (message.presentation?.blocks ?? [])
      .map((block, index) => ({ block, anchor: blockAnchor(message.id, index) }))
      .filter(({ block }) => block.type !== "explanation"),
  );
  const activityInfo = pageInfo(activities.length, 8, activityPage);

  function goTo(anchor: string) {
    onNavigate();
    // El panel móvil retiene el foco hasta cerrarse.
    setTimeout(() => {
      const target = document.getElementById(anchor);
      target?.scrollIntoView({ block: "start" });
      target?.focus({ preventScroll: true });
    }, 350);
  }

  return (
    <Tabs defaultValue="ruta" className="gap-5 p-4">
      <TabsList className="w-full">
        <TabsTrigger value="ruta">{en ? "Path" : "Ruta"}</TabsTrigger>
        <TabsTrigger value="actividades">{en ? "Activities" : "Actividades"}</TabsTrigger>
      </TabsList>

      <TabsContent value="ruta" className="grid gap-5">
        {next && (
          <section aria-labelledby="siguiente" className="grid gap-2 rounded-xl bg-brand-subtle p-4">
            <p className="text-sm text-muted-foreground">{en ? "Recommended practice" : "Ahora conviene practicar"}</p>
            <h2 id="siguiente" className="text-lg leading-tight font-semibold text-brand-foreground">
              {next.title}
            </h2>
            <Badge variant={statusOf(next.slug).variant}>{statusOf(next.slug).label}</Badge>
            {showReasons && <p className="text-sm leading-relaxed">{plan.reason}</p>}
            <div>
              <Button size="sm" variant="outline" onClick={() => onQuestion(next.title)}>
                {en ? "Question recommendation" : "Cuestionar sugerencia"}
              </Button>
            </div>
          </section>
        )}
        <AiPlan
          title={en ? "Path to your goal" : "Camino al objetivo"}
          steps={plan.steps.map((step) => ({
            title: concept(step.concept)?.title ?? step.concept,
            description: statusOf(step.concept).label,
            status: step.status,
          }))}
        />
      </TabsContent>

      <TabsContent value="actividades" className="grid gap-2">
        <PaginationControls en={en} label={en ? "Activity pages" : "Paginación de actividades"} info={activityInfo} onPageChange={setActivityPage} />
        {activities.length === 0 && <p className="text-sm text-muted-foreground">{en ? "No activities yet." : "Aún no hay actividades."}</p>}
        <ul className="grid gap-1">
          {activities.slice(activityInfo.offset, activityInfo.end).map(({ block, anchor }) => {
            const { icon: Icon, label } = blockRegistry[block.type];
            return (
              <li key={anchor}>
                <button
                  type="button"
                  onClick={() => goTo(anchor)}
                  className="flex w-full items-start gap-3 rounded-lg p-3 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-foreground" />
                  <span className="grid gap-0.5 text-sm">
                    {blockTitle(block, en)}
                    <span className="text-xs text-subtle-foreground">{en ? englishBlockLabels[block.type] : label}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </TabsContent>
    </Tabs>
  );
}
