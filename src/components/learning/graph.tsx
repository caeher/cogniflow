"use client";

import "@xyflow/react/dist/style.css";
import { Background, Controls, Handle, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { useMemo, useState } from "react";
import { Badge, cn, Progress, Tooltip, TooltipContent, TooltipTrigger } from "ues-ui";
import { useLocale } from "@/lib/i18n/client";
import { formatScore, masteryLabels, englishMasteryLabels } from "@/lib/format";
import type { Concept, Mastery, Prerequisite } from "@/lib/learning/types";

type ConceptNodeData = { concept: Concept; mastery?: Mastery; isNext: boolean };
type ConceptNode = Node<ConceptNodeData, "concept">;

const nodeTypes = { concept: ConceptCard };
const COLUMN = 220;
const ROW = 150;

type Props = { concepts: Concept[]; prerequisites: Prerequisite[]; mastery: Mastery[]; nextConcept: string };

export function ConceptMap({ concepts, prerequisites, mastery, nextConcept }: Props) {
  const en = useLocale().locale === "en";
  const labels = en ? englishMasteryLabels : masteryLabels;
  const [selected, setSelected] = useState(nextConcept);
  const masteryOf = (slug: string) => mastery.find((item) => item.concept === slug);
  const titleOf = (slug: string) => concepts.find((item) => item.slug === slug)?.title;

  const positions = useMemo(() => layout(concepts, prerequisites), [concepts, prerequisites]);
  const nodes: ConceptNode[] = concepts.map((concept) => ({
    id: concept.slug,
    type: "concept",
    position: positions[concept.slug],
    selected: concept.slug === selected,
    ariaLabel: `${concept.title}: ${labels[masteryOf(concept.slug)?.status ?? "unknown"].label}`,
    data: { concept, mastery: masteryOf(concept.slug), isNext: concept.slug === nextConcept },
  }));
  const edges: Edge[] = prerequisites.map(({ concept, prerequisite }) => ({
    id: `${prerequisite}-${concept}`,
    source: prerequisite,
    target: concept,
    focusable: false,
    style: { stroke: "var(--border-strong)", strokeWidth: 1.5 },
  }));

  const concept = concepts.find((item) => item.slug === selected);
  const detail = masteryOf(selected);
  const status = labels[detail?.status ?? "unknown"];
  const required = prerequisites.filter((edge) => edge.concept === selected).map((edge) => titleOf(edge.prerequisite));

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <div className="min-h-0 flex-1" role="region" aria-label={en ? "Prerequisite map" : "Mapa de prerrequisitos"}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          nodesDraggable={false}
          nodesConnectable={false}
          onNodesChange={(changes) => {
            for (const change of changes) if (change.type === "select" && change.selected) setSelected(change.id);
          }}
          fitView
          fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
          minZoom={0.3}
          maxZoom={1.5}
          style={{ background: "var(--background)" }}
        >
          <Background color="var(--border-strong)" gap={24} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      {concept && (
        <aside
          aria-live="polite"
          aria-label={en ? "Selected concept" : "Concepto seleccionado"}
          className="grid max-h-[45%] shrink-0 content-start gap-4 overflow-y-auto border-t bg-card p-5 lg:max-h-none lg:w-80 lg:border-t-0 lg:border-l"
        >
          <div className="grid justify-items-start gap-2">
            <h2 className="text-lg font-semibold">{concept.title}</h2>
            <Badge variant={status.variant}>{status.label}</Badge>
            <p className="text-sm text-muted-foreground">{concept.description}</p>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <dt className="text-muted-foreground">{en ? "Estimated mastery" : "Dominio estimado"}</dt>
            <dd className="tabular">{formatScore(detail?.score ?? null)}</dd>
            <dt className="text-muted-foreground">{en ? "Evidence" : "Evidencias"}</dt>
            <dd className="tabular">{detail?.evidenceCount ?? 0}</dd>
            <dt className="text-muted-foreground">{en ? "Requires" : "Requiere"}</dt>
            <dd>{required.length ? required.join(", ") : (en ? "No prerequisites" : "Nada previo")}</dd>
          </dl>
        </aside>
      )}
    </div>
  );
}

function ConceptCard({ data, selected }: NodeProps<ConceptNode>) {
  const en = useLocale().locale === "en";
  const { concept, mastery, isNext } = data;
  const status = (en ? englishMasteryLabels : masteryLabels)[mastery?.status ?? "unknown"];
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          className={cn(
            "grid w-48 gap-2 rounded-xl border bg-card p-3 text-left text-card-foreground",
            isNext && "border-primary bg-brand-subtle",
            selected && "ring-2 ring-ring",
          )}
        >
          <Handle type="target" position={Position.Top} isConnectable={false} className="opacity-0" />
          <p className="text-sm leading-tight font-medium">{concept.title}</p>
          <div className="flex items-center justify-between gap-2">
            <Badge size="sm" variant={status.variant}>
              {status.label}
            </Badge>
            <span className="tabular text-xs text-muted-foreground">{formatScore(mastery?.score ?? null)}</span>
          </div>
          <Progress value={(mastery?.score ?? 0) * 100} aria-label={`${en ? "Mastery of" : "Dominio de"} ${concept.title}`} className="h-1" />
          <Handle type="source" position={Position.Bottom} isConnectable={false} className="opacity-0" />
        </div>
      </TooltipTrigger>
      <TooltipContent>{isNext ? `${en ? "Recommended next." : "Siguiente recomendado."} ${concept.description}` : concept.description}</TooltipContent>
    </Tooltip>
  );
}

/** Coloca cada concepto una fila por debajo de su prerrequisito más profundo. Solo es presentación. */
function layout(concepts: Concept[], prerequisites: Prerequisite[]) {
  const depth: Record<string, number> = Object.fromEntries(concepts.map(({ slug }) => [slug, 0]));
  // Tantas pasadas como nodos: suficiente para un grafo sin ciclos y siempre termina.
  for (let pass = 0; pass < concepts.length; pass++) {
    for (const { concept, prerequisite } of prerequisites) {
      depth[concept] = Math.min(concepts.length, Math.max(depth[concept], depth[prerequisite] + 1));
    }
  }
  const positions: Record<string, { x: number; y: number }> = {};
  for (let level = 0; level <= concepts.length; level++) {
    const row = concepts.filter(({ slug }) => depth[slug] === level);
    row.forEach(({ slug }, column) => {
      // Un nodo solo se centra bajo sus prerrequisitos para que las aristas no crucen otras tarjetas.
      const parents = prerequisites.flatMap((edge) => (edge.concept === slug ? (positions[edge.prerequisite]?.x ?? []) : []));
      const center = parents.length ? parents.reduce((sum, x) => sum + x, 0) / parents.length : 0;
      const spread = (column - (row.length - 1) / 2) * COLUMN;
      positions[slug] = { x: row.length === 1 ? center : spread, y: level * ROW };
    });
  }
  return positions;
}
