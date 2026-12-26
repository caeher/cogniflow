import { getLocale } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { getDemoPlan, getGraph, getOnboardingDraft } from "@/lib/client/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLocale()) === "en" ? "Getting started" : "Primeros pasos" };
}

export default async function OnboardingPage() {
  const locale = await getLocale();
  return <OnboardingFlow concepts={getGraph(locale).concepts} plan={getDemoPlan(locale)} draft={await getOnboardingDraft()} />;
}
