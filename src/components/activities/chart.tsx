"use client";

import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, type ChartConfig } from "ues-ui";
import { blockTitle } from "@/lib/genui/registry";
import type { BlockOf } from "@/lib/genui/schema";
import { useLocale } from "@/lib/i18n/client";
import { ActivityCard } from "./activity-card";

const config = { value: { label: "Valor", color: "var(--chart-1)" } } satisfies ChartConfig;

export function DataChart({ block }: { block: BlockOf<"chart"> }) {
  const en = useLocale().locale === "en";
  const data = block.labels.map((label, i) => ({ label, value: block.values[i] }));
  const summary = data.map(({ label, value }) => `${label}: ${value}`).join("; ");
  return (
    <ActivityCard type="chart" title={blockTitle(block, en)}>
      <ChartContainer config={config} className="aspect-auto h-56 w-full" role="img" aria-label={`${blockTitle(block, en)}. ${summary}`}>
        <BarChart data={data} margin={{ top: 20, right: 8, bottom: 20, left: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            label={block.xLabel && { value: block.xLabel, position: "insideBottom", offset: -12 }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={48}
            label={block.yLabel && { value: block.yLabel, angle: -90, position: "insideLeft", style: { textAnchor: "middle" } }}
          />
          <Bar dataKey="value" fill="var(--color-value)" radius={4} maxBarSize={72} isAnimationActive={false}>
            {data.length <= 12 && <LabelList dataKey="value" position="top" className="fill-foreground" />}
          </Bar>
        </BarChart>
      </ChartContainer>
    </ActivityCard>
  );
}
