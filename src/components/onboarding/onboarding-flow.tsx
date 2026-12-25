"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Diagnostic } from "@/components/learning/diagnostic";
import { completeOnboarding, useAccount } from "@/lib/account";
import { learningClient } from "@/lib/client";
import type { CreateSessionInput, CreateSessionResult } from "@/lib/learning/contracts";
import type { Concept, Plan } from "@/lib/learning/types";
import { usePreferences } from "@/lib/preferences";
import { LevelStep, type LevelAnswers } from "./level-step";
import { ResultStep } from "./result-step";
import { StepsPanel } from "./steps-panel";
import { TopicStep, type TopicAnswers } from "./topic-step";

export function OnboardingFlow({ concepts, plan }: { concepts: Concept[]; plan: Plan | null }) {
  const router = useRouter();
  const { account } = useAccount();
  const { language } = usePreferences();
  const [step, setStep] = useState(0);
  const [topic, setTopic] = useState<TopicAnswers>({ topicId: "", custom: "", goal: "" });
  const [level, setLevel] = useState<LevelAnswers>({ level: "", minutes: "20" });
  const [session, setSession] = useState<CreateSessionResult & { key: string }>();
  const [route, setRoute] = useState(plan);

  /** Crea la sesión con las respuestas. Si falla, LevelStep muestra el error y conserva lo elegido. */
  async function startDiagnostic() {
    const minutes = Number(level.minutes) as CreateSessionInput["minutes"];
    const input: CreateSessionInput = { goal: topic.goal, language, minutes };
    const key = JSON.stringify(input);
    // Volver atrás sin cambiar nada conserva la sesión en vez de crear otra.
    if (session?.key !== key) {
      const created = await learningClient.createSession(input);
      setSession({ ...created, key });
      setRoute(created.plan ?? plan);
    }
    setStep(2);
  }

  function finish() {
    if (!session) return;
    completeOnboarding();
    router.push(`/learn/${session.sessionId}`);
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
              concepts={concepts}
              onBack={() => setStep(1)}
              onFinish={(updated) => {
                if (updated) setRoute(updated);
                setStep(3);
              }}
            />
          )}
          {step === 3 && <ResultStep goal={topic.goal} level={level.level} concepts={concepts} plan={route} onFinish={finish} />}
        </div>
      </main>
    </>
  );
}
