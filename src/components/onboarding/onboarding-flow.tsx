"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Diagnostic } from "@/components/learning/diagnostic";
import { completeOnboarding, useAccount } from "@/lib/account";
import { isDemo, learningClient } from "@/lib/client";
import { declaredLevel, type CreateSessionInput, type CreateSessionResult, type OnboardingDraft } from "@/lib/learning/contracts";
import type { Concept, Plan } from "@/lib/learning/types";
import { usePreferences } from "@/lib/preferences";
import { LevelStep, type LevelAnswers } from "./level-step";
import { ResultStep } from "./result-step";
import { StepsPanel } from "./steps-panel";
import { restoreTopic, TopicStep } from "./topic-step";

export function OnboardingFlow({ concepts, plan, draft }: { concepts: Concept[]; plan: Plan | null; draft?: OnboardingDraft | null }) {
  const router = useRouter();
  const { account } = useAccount();
  const { language } = usePreferences();
  const [step, setStep] = useState(draft ? (draft.diagnostic.length ? 2 : 3) : 0);
  const [topic, setTopic] = useState(() => restoreTopic(draft?.goal));
  const [level, setLevel] = useState<LevelAnswers>({ level: draft?.level ?? "", minutes: String(draft?.minutes ?? 20) });
  const [session, setSession] = useState<CreateSessionResult & { key: string } | undefined>(() => draft ? {
    ...draft,
    key: JSON.stringify({ goal: draft.goal, language: draft.language, minutes: draft.minutes ?? 20, onboarding: { level: draft.level } }),
  } : undefined);
  const [route, setRoute] = useState(draft?.plan ?? plan);
  const [finishStatus, setFinishStatus] = useState<"idle" | "saving" | "error">("idle");

  /** Crea la sesión con las respuestas. Si falla, LevelStep muestra el error y conserva lo elegido. */
  async function startDiagnostic() {
    const minutes = Number(level.minutes) as CreateSessionInput["minutes"];
    const input: CreateSessionInput = { goal: topic.goal, language, minutes, onboarding: { level: declaredLevel.parse(level.level) } };
    const key = JSON.stringify(input);
    // Volver atrás sin cambiar nada conserva la sesión en vez de crear otra.
    const chosen = session?.key === key ? session : { ...await learningClient.createSession(input), key };
    setSession(chosen);
    setRoute(chosen.plan ?? plan);
    setStep(chosen.diagnostic.length ? 2 : 3);
  }

  async function finish() {
    if (!session) return;
    setFinishStatus("saving");
    try {
      await completeOnboarding(session.sessionId);
      const destination = `/learn/${session.sessionId}`;
      if (isDemo) router.push(destination);
      else window.location.replace(destination);
    } catch {
      setFinishStatus("error");
    }
  }

  return (
    <>
      <StepsPanel step={step} />
      <main className="flex px-4 py-8 sm:px-6 lg:px-14 lg:py-14">
        <div className="mx-auto w-full max-w-2xl lg:my-auto">
          {step === 0 && <TopicStep name={account?.name} value={topic} onChange={setTopic} onNext={() => setStep(1)} />}
          {step === 1 && <LevelStep value={level} onChange={setLevel} onBack={() => setStep(0)} onNext={startDiagnostic} />}
          {step === 2 && session && (
            <Diagnostic
              sessionId={session.sessionId}
              questions={session.diagnostic}
              concepts={session.concepts ?? concepts}
              onBack={() => setStep(1)}
              onFinish={(result) => {
                if (result?.nextPlan) setRoute(result.nextPlan);
                setStep(3);
              }}
            />
          )}
          {step === 3 && (
            <ResultStep
              goal={topic.goal}
              level={level.level}
              concepts={session?.concepts ?? concepts}
              plan={route}
              introduction={session?.introduction}
              status={finishStatus}
              onFinish={() => void finish()}
            />
          )}
        </div>
      </main>
    </>
  );
}
