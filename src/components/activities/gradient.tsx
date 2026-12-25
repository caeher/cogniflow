"use client";

import { useState } from "react";
import { CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";
import { Badge, Button, ChartContainer, SliderField, type ChartConfig } from "ues-ui";
import { GRADIENT_LIMITS, type BlockOf } from "@/lib/genui/schema";
import { simulateGradientDescent, type GradientBehavior } from "@/lib/gradient";
import { ActivityCard } from "./activity-card";
import type { OnLearningEvent } from "./types";

const config = {
  curve: { label: "f(x) = x²", color: "var(--chart-5)" },
  path: { label: "Trayectoria", color: "var(--chart-1)" },
} satisfies ChartConfig;

const behaviors: Record<GradientBehavior, { label: string; variant: "success" | "warning" | "info" }> = {
  converge: { label: "Converge", variant: "success" },
  oscila: { label: "Oscila", variant: "info" },
  diverge: { label: "Diverge", variant: "warning" },
  mínimo: { label: "Ya está en el mínimo", variant: "success" },
};

const VIEW = 6;
const curve = Array.from({ length: 49 }, (_, i) => {
  const x = -VIEW + (i * VIEW) / 24;
  return { x, loss: x ** 2 };
});
const number = new Intl.NumberFormat("es-SV", { maximumFractionDigits: 3 });

type Props = { block: BlockOf<"gradient">; onEvent: OnLearningEvent };

export function GradientSimulator({ block, onEvent }: Props) {
  const [initialX, setInitialX] = useState(block.initialX);
  const [learningRate, setLearningRate] = useState(block.learningRate);
  const [iterations, setIterations] = useState(block.iterations);
  const [status, setStatus] = useState<"idle" | "sending" | "error" | "done">("idle");

  const { points, behavior } = simulateGradientDescent({ initialX, learningRate, iterations });
  const visible = points.filter((point) => Math.abs(point.x) <= VIEW);
  const last = points[points.length - 1];

  async function complete() {
    if (!block.activityId) return;
    setStatus("sending");
    try {
      await onEvent({
        action: "simulator.complete",
        activityId: block.activityId,
        payload: { initialX, learningRate, iterations },
      });
      setStatus("done");
    } catch {
      setStatus("error");
    }
  }

  return (
    <ActivityCard type="gradient" title="Descenso del gradiente en f(x) = x²" note="No cambia tu dominio">
      <div className="grid gap-5 sm:grid-cols-3">
        <SliderField
          label="x inicial"
          {...GRADIENT_LIMITS.initialX}
          step={0.5}
          value={[initialX]}
          onValueChange={([value]) => setInitialX(value)}
          showValue
        />
        <SliderField
          label="Tasa de aprendizaje (η)"
          {...GRADIENT_LIMITS.learningRate}
          step={0.01}
          value={[learningRate]}
          onValueChange={([value]) => setLearningRate(value)}
          formatValue={(value) => value.toFixed(2)}
          showValue
        />
        <SliderField
          label="Iteraciones"
          {...GRADIENT_LIMITS.iterations}
          step={1}
          value={[iterations]}
          onValueChange={([value]) => setIterations(value)}
          showValue
        />
      </div>

      <ChartContainer
        config={config}
        className="aspect-auto h-64 w-full"
        role="img"
        aria-label={`Trayectoria sobre f(x) = x². ${behaviors[behavior].label}. x final: ${number.format(last.x)}.`}
      >
        <ComposedChart margin={{ top: 8, right: 8, bottom: 20, left: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            type="number"
            dataKey="x"
            domain={[-VIEW, VIEW]}
            ticks={[-6, -3, 0, 3, 6]}
            allowDataOverflow
            label={{ value: "x", position: "insideBottom", offset: -12 }}
          />
          <YAxis
            type="number"
            domain={[0, VIEW ** 2]}
            ticks={[0, 12, 24, 36]}
            allowDataOverflow
            width={44}
            label={{ value: "f(x)", angle: -90, position: "insideLeft" }}
          />
          <Line data={curve} dataKey="loss" stroke="var(--color-curve)" strokeWidth={2} dot={false} isAnimationActive={false} />
          <Line
            data={visible}
            dataKey="loss"
            stroke="var(--color-path)"
            strokeWidth={1.5}
            dot={{ r: 4, fill: "var(--color-path)" }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ChartContainer>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <Badge variant={behaviors[behavior].variant}>{behaviors[behavior].label}</Badge>
        <span>
          x final <span className="tabular">{number.format(last.x)}</span>
        </span>
        <span>
          Pérdida <span className="tabular">{number.format(last.loss)}</span>
        </span>
        {visible.length < points.length && (
          <span className="text-muted-foreground">
            {points.length - visible.length} de {points.length} puntos quedan fuera del gráfico
          </span>
        )}
      </div>

      {status === "error" && <p role="alert" className="text-sm text-destructive">No se pudo registrar. Inténtalo de nuevo.</p>}
      {block.activityId && (
        <div>
          <Button variant="outline" onClick={complete} disabled={status === "sending" || status === "done"}>
            {status === "done" ? "Simulación finalizada" : "Finalizar simulación"}
          </Button>
        </div>
      )}
    </ActivityCard>
  );
}
