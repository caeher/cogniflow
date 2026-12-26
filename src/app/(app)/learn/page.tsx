import { getLocale } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { StartFlow } from "@/components/learning/start-flow";
import { getGraph } from "@/lib/client/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLocale()) === "en" ? "Learn" : "Aprender" };
}

export default async function LearnPage() {
  return <StartFlow concepts={getGraph(await getLocale()).concepts} />;
}
