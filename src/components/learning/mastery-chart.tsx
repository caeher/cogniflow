"use client";

import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, type ChartConfig } from "ues-ui";
import { useLocale } from "@/lib/i18n/client";
import { formatScore } from "@/lib/format";

const config = { score: { label: "Dominio", color: "var(--chart-1)" } } satisfies ChartConfig;

type Props = { data: { concept: string; score: number | null }[] };

/** Los conceptos sin evidencia quedan sin barra: ausencia de datos no es un cero. */
export function MasteryChart({ data }: Props) {
  const en = useLocale().locale === "en";
  const summary = data.map(({ concept, score }) => `${concept}: ${score === null ? (en ? "no evidence" : "sin evidencia") : formatScore(score)}`).join("; ");
  const bars = data.map(({ concept, score }) => ({
    concept,
    score: score === null ? null : score * 100,
    label: score === null ? null : formatScore(score),
  }));
  return (
    <ChartContainer config={config} className="aspect-auto h-80 w-full" role="img" aria-label={`${en ? "Mastery by concept" : "Dominio por concepto"}. ${summary}`}>
      <BarChart data={bars} layout="vertical" margin={{ top: 16, right: 52, bottom: 0, left: 0 }}>
        <CartesianGrid horizontal={false} />
        <XAxis type="number" domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} unit=" %" tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="concept" width={130} tickLine={false} axisLine={false} />
        <Bar dataKey="score" fill="var(--color-score)" radius={4} maxBarSize={18} isAnimationActive={false}>
          <LabelList dataKey="label" position="right" className="fill-foreground" />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
