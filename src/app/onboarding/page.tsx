import type { Metadata } from "next";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { getDemoPlan, getGraph } from "@/lib/learning/queries";

export const metadata: Metadata = { title: "Primeros pasos" };

export default function OnboardingPage() {
  return <OnboardingFlow concepts={getGraph().concepts} plan={getDemoPlan()} />;
}
