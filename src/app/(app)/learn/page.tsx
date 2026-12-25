import type { Metadata } from "next";
import { StartFlow } from "@/components/learning/start-flow";
import { getGraph } from "@/lib/learning/queries";

export const metadata: Metadata = { title: "Aprender" };

export default function LearnPage() {
  return <StartFlow concepts={getGraph().concepts} />;
}
