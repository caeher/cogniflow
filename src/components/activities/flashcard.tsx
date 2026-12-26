"use client";

import { useId, useState } from "react";
import { Button } from "ues-ui";
import type { BlockOf } from "@/lib/genui/schema";
import { useLocale } from "@/lib/i18n/client";
import { ActivityCard } from "./activity-card";
import type { OnLearningEvent } from "./types";

type Props = { block: BlockOf<"flashcard">; onEvent: OnLearningEvent };

export function Flashcard({ block, onEvent }: Props) {
  const en = useLocale().locale === "en";
  const answerId = useId();
  const [revealed, setRevealed] = useState(false);
  const [failed, setFailed] = useState(false);

  function toggle() {
    setRevealed(!revealed);
    if (revealed || !block.activityId) return;
    setFailed(false);
    onEvent({ action: "flashcard.reveal", activityId: block.activityId, payload: {} }).catch(() => setFailed(true));
  }

  return (
    <ActivityCard type="flashcard" title={block.front}>
      <div id={answerId} aria-live="polite" className="empty:hidden">
        {revealed && <p className="rounded-lg bg-muted px-4 py-3 text-sm">{block.back}</p>}
      </div>
      {!revealed && <p className="text-sm text-muted-foreground">{en ? "Try to answer before seeing the solution." : "Intenta responder antes de ver la solución."}</p>}
      {failed && <p role="alert" className="text-sm text-destructive">{en ? "Could not record this review." : "No se pudo registrar este repaso."}</p>}
      <div>
        <Button variant="outline" aria-expanded={revealed} aria-controls={answerId} onClick={toggle}>
          {revealed ? (en ? "Hide answer" : "Ocultar respuesta") : (en ? "Show answer" : "Mostrar respuesta")}
        </Button>
      </div>
    </ActivityCard>
  );
}
