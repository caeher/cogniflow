"use client";

import { Bar, BarChart, CartesianGrid, LabelList, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, type ChartConfig } from "ues-ui";

const config = { score: { label: "Dominio", color: "var(--chart-1)" } } satisfies ChartConfig;

type Props = { data: { concept: string; score: number | null }[] };

/** Los conceptos sin evidencia quedan sin barra: ausencia de datos no es un cero. */
export function MasteryChart({ data }: Props) {
  const summary = data.map(({ concept, score }) => `${concept}: ${score === null ? "sin evidencia" : `${score} %`}`).join("; ");
  return (
    <ChartContainer config={config} className="aspect-auto h-80 w-full" role="img" aria-label={`Dominio por concepto. ${summary}`}>
      <BarChart data={data} layout="vertical" margin={{ top: 16, right: 44, bottom: 0, left: 0 }}>
        <CartesianGrid horizontal={false} />
        <XAxis type="number" domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} unit=" %" tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="concept" width={130} tickLine={false} axisLine={false} />
        <ReferenceLine
          x={80}
          stroke="var(--border-strong)"
          strokeDasharray="4 4"
          label={{ value: "Dominio", position: "top", fill: "var(--subtle-foreground)", fontSize: 11 }}
        />
        <Bar dataKey="score" fill="var(--color-score)" radius={4} maxBarSize={18} isAnimationActive={false}>
          <LabelList dataKey="score" position="right" className="fill-foreground" />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
