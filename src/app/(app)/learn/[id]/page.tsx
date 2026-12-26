import { getLocale } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SessionView } from "@/components/learning/session-view";
import { getGraph, getSession } from "@/lib/client/server";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const session = await getSession((await params).id);
  return { title: session?.goal ?? "Sesión" };
}

export default async function SessionPage({ params }: Props) {
  const session = await getSession((await params).id);
  if (!session) notFound();
  return <SessionView key={session.id} session={session} concepts={(session.graph ?? getGraph(await getLocale())).concepts} />;
}
