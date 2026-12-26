"use client";

import "@xyflow/react/dist/style.css";
import { Background, Controls, MarkerType, ReactFlow, type Edge, type Node } from "@xyflow/react";
import { useId } from "react";
import type { BlockOf } from "@/lib/genui/schema";
import { useLocale } from "@/lib/i18n/client";
import { ActivityCard } from "./activity-card";

const fitOptions = { padding: 0.2, maxZoom: 1 };
const arrowColor = "var(--muted-foreground)";
const nodeStyle = {
  display: "grid",
  placeItems: "center",
  overflowWrap: "anywhere",
  fontSize: 14,
  fontWeight: 500,
  lineHeight: 1.25,
} as const;

export function Diagram({ block }: { block: BlockOf<"diagram"> }) {
  const en = useLocale().locale === "en";
  const flowId = useId();
  const nodes: Node[] = block.rows.flatMap((row, level) => row.map(({ id, label }, column) => ({
    id,
    data: { label },
    position: { x: (column - (row.length - 1) / 2) * 210, y: level * 126 },
    width: 176,
    height: 76,
    style: nodeStyle,
  })));
  const labels = new Map(block.rows.flat().map(({ id, label }) => [id, label]));
  const edges: Edge[] = block.edges.map(({ source, target, label }) => ({
    id: `${source}:${target}`,
    source,
    target,
    label: label ?? undefined,
    style: { stroke: arrowColor, strokeWidth: 1.5 },
    markerEnd: { type: MarkerType.ArrowClosed, color: arrowColor },
    labelStyle: { fill: "var(--foreground)", fontSize: 12 },
    labelBgStyle: { fill: "var(--muted)" },
  }));

  return (
    <ActivityCard type="diagram" title={block.title}>
      <div className="h-80 overflow-hidden rounded-lg border bg-muted/40 sm:h-96" role="region" aria-label={block.title}>
        <ReactFlow
          id={flowId}
          nodes={nodes}
          edges={edges}
          nodesDraggable={false}
          nodesConnectable={false}
          nodesFocusable={false}
          edgesFocusable={false}
          elementsSelectable={false}
          zoomOnScroll={false}
          zoomOnDoubleClick={false}
          fitView
          fitViewOptions={fitOptions}
          minZoom={0.2}
          ariaLabelConfig={{
            "controls.ariaLabel": en ? "Diagram controls" : "Controles del diagrama",
            "controls.zoomIn.ariaLabel": en ? "Zoom in" : "Acercar",
            "controls.zoomOut.ariaLabel": en ? "Zoom out" : "Alejar",
            "controls.fitView.ariaLabel": en ? "Fit view" : "Ajustar a la vista",
          }}
          className="[--xy-controls-button-background-color:var(--card)] [--xy-controls-button-background-color-hover:var(--muted)] [--xy-controls-button-border-color:var(--border)] [--xy-controls-button-color:var(--card-foreground)] [--xy-controls-button-color-hover:var(--foreground)] [--xy-node-background-color:var(--card)] [--xy-node-border:1px_solid_var(--border-strong)] [--xy-node-border-radius:var(--radius-lg)] [--xy-node-color:var(--card-foreground)] [&_.react-flow__handle]:invisible"
        >
          <Background color="var(--border-strong)" gap={20} />
          <Controls showInteractive={false} fitViewOptions={fitOptions} />
        </ReactFlow>
      </div>
      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer">{en ? "Connections as text" : "Conexiones en texto"}</summary>
        <ul className="mt-2 grid list-disc gap-1 pl-5">
          {edges.map(({ id, source, target, label }) => (
            <li key={id}>{labels.get(source)} → {labels.get(target)}{label && <> ({label})</>}</li>
          ))}
        </ul>
      </details>
    </ActivityCard>
  );
}
