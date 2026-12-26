import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConceptMap } from "@/components/learning/graph";
import { SessionHeader } from "@/components/learning/session-header";
import { getGraph, getSession } from "@/lib/client/server";

export const metadata: Metadata = { title: "Mapa de conceptos" };

export default async function MapPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession((await params).id);
  if (!session) notFound();
  return (
    <div className="flex h-full flex-col">
      <SessionHeader sessionId={session.id} goal={session.goal} view="map" />
      <ConceptMap key={session.id} {...(session.graph ?? getGraph())} mastery={session.mastery} nextConcept={session.plan.nextConcept} />
    </div>
  );
}
