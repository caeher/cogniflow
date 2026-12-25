import type { Metadata } from "next";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { getDemoPlan, getGraph, getOnboardingDraft } from "@/lib/client/server";

export const metadata: Metadata = { title: "Primeros pasos" };

export default async function OnboardingPage() {
  return <OnboardingFlow concepts={getGraph().concepts} plan={getDemoPlan()} draft={await getOnboardingDraft()} />;
}
