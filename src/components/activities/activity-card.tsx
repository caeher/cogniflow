"use client";

import { useLocale } from "@/lib/i18n/client";
import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "ues-ui";
import { blockRegistry, englishBlockLabels } from "@/lib/genui/registry";
import type { Block } from "@/lib/genui/schema";

type Props = { type: Block["type"]; title: string; note?: string; children: ReactNode };

/** Marco común de las actividades interactivas. */
export function ActivityCard({ type, title, note, children }: Props) {
  const { icon: Icon, label } = blockRegistry[type];
  const en = useLocale().locale === "en";
  return (
    <Card className="w-full gap-4">
      <CardHeader className="gap-2">
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-subtle-foreground">
          <Icon aria-hidden className="size-3.5 text-brand-foreground" />
          {en ? englishBlockLabels[type] : label}
          {note && <span>· {note}</span>}
        </p>
        <CardTitle className="text-base leading-snug">{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid min-w-0 gap-4">{children}</CardContent>
    </Card>
  );
}
