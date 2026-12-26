"use client";

import { PanelRight } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Button,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  Sheet,
  SheetContent,
  SheetClose,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "ues-ui";
import { isDemo, learningClient } from "@/lib/client";
import type { EventResult, LearningAction } from "@/lib/learning/contracts";
import type { Concept, LearningSession, Message } from "@/lib/learning/types";
import { useLocale } from "@/lib/i18n/client";
import { TutorChat } from "./chat";
import { Diagnostic } from "./diagnostic";
import { SessionHeader } from "./session-header";
import { SessionPanel } from "./session-panel";

const desktop = "(min-width: 1024px)";
function subscribe(listener: () => void) {
  const query = window.matchMedia(desktop);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

type Props = { session: LearningSession; concepts: Concept[] };
/** Sin `text`, pide la siguiente actividad. */
type Turn = { turnId: string; text?: string };

export function SessionView({ session, concepts }: Props) {
  const [diagnosticComplete, setDiagnosticComplete] = useState(!session.diagnostic?.length);
  const [result, setResult] = useState<EventResult>();

  if (!diagnosticComplete && session.diagnostic?.length) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-14">
        <Diagnostic sessionId={session.id} questions={session.diagnostic} concepts={concepts} onFinish={(result) => {
          setResult(result);
          setDiagnosticComplete(true);
        }} />
      </div>
    );
  }
  return <TutorSession concepts={concepts} session={{
    ...session,
    plan: result?.nextPlan ?? session.plan,
    mastery: result?.mastery ?? session.mastery,
  }} />;
}

function TutorSession({ session, concepts }: Props) {
  const en = useLocale().locale === "en";
  const isDesktop = useSyncExternalStore(subscribe, () => window.matchMedia(desktop).matches, () => true);
  const [messages, setMessages] = useState<Message[]>(session.messages);
  const [plan, setPlan] = useState(session.plan);
  const [mastery, setMastery] = useState(session.mastery);
  const [draft, setDraft] = useState("");
  // Una sesión nueva solo tiene el objetivo: la primera lección se pide al abrirla.
  const [needsLesson] = useState(() => !isDemo && !session.messages.some(({ role }) => role === "assistant"));
  const [busy, setBusy] = useState(needsLesson);
  const [streaming, setStreaming] = useState<Message>();
  const [failed, setFailed] = useState<Turn>();
  const [panelOpen, setPanelOpen] = useState(false);
  const request = useRef<AbortController>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    // El id de la sesión identifica el turno inicial: recargar no genera otra lección.
    if (needsLesson) void run({ turnId: session.id });
    return () => request.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al montar; la página usa `key` por sesión.
  }, []);

  async function dispatch(action: LearningAction): Promise<EventResult> {
    const result = await learningClient.sendEvent(session.id, action);
    if (result.nextPlan) setPlan(result.nextPlan);
    if (result.mastery) setMastery(result.mastery);
    return result;
  }

  async function run(turn: Turn) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      const result = await learningClient.sendTurn(
        { sessionId: session.id, ...turn },
        ({ text, blocks }) => {
          if (request.current !== controller) return;
          const presentation = blocks.length ? { version: 1 as const, blocks } : undefined;
          setStreaming(text ? { id: turn.turnId, role: "assistant", text, presentation } : undefined);
        },
        controller.signal,
      );
      if (request.current !== controller) return;
      setMessages((current) => [...current, result.message]);
      if (result.plan) setPlan(result.plan);
      if (result.mastery) setMastery(result.mastery);
    } catch {
      if (!controller.signal.aborted) setFailed(turn);
    } finally {
      if (request.current === controller) {
        setStreaming(undefined);
        setBusy(false);
      }
    }
  }

  function start(turn: Turn) {
    setFailed(undefined);
    setStreaming(undefined);
    setBusy(true);
    void run(turn);
  }

  function send(value: string) {
    const text = value.trim();
    if (!text) return;
    setDraft("");
    const turnId = crypto.randomUUID();
    setMessages((current) => [...current, { id: `${turnId}-user`, role: "user", text }]);
    start({ turnId, text });
  }

  function question(conceptTitle: string) {
    setPanelOpen(false);
    setDraft(session.language === "en" ? `Why do you recommend “${conceptTitle}”? I think ` : `¿Por qué me recomiendas «${conceptTitle}»? Creo que `);
    // Espera a que el panel móvil devuelva el foco antes de moverlo.
    setTimeout(() => input.current?.focus(), 350);
  }

  const panel = (
    <SessionPanel
      concepts={concepts}
      plan={plan}
      mastery={mastery}
      messages={messages}
      onQuestion={question}
      onNavigate={() => setPanelOpen(false)}
    />
  );

  return (
    <div className="flex h-full flex-col">
      <SessionHeader
        sessionId={session.id}
        goal={session.goal}
        view="session"
        actions={
          <Button size="sm" variant="outline" className="lg:hidden" onClick={() => setPanelOpen(true)}>
            <PanelRight aria-hidden />
            {en ? "View path" : "Ver ruta"}
          </Button>
        }
      />
      <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
        <ResizablePanel id="chat" defaultSize="68%" minSize="45%">
          <TutorChat
            language={session.language}
            messages={messages}
            streaming={streaming}
            busy={busy}
            draft={draft}
            onDraftChange={setDraft}
            inputRef={input}
            send={send}
            stop={() => request.current?.abort()}
            onRetry={failed && (() => start(failed))}
            onContinue={isDemo || busy || failed ? undefined : () => start({ turnId: crypto.randomUUID() })}
            onEvent={dispatch}
          />
        </ResizablePanel>
        {isDesktop && <ResizableHandle withHandle className="max-lg:hidden" />}
        {isDesktop && (
          <ResizablePanel id="ruta" defaultSize="32%" minSize="24%" className="max-lg:hidden">
            <aside aria-label={en ? "Path and activities" : "Ruta y actividades"} className="h-full overflow-y-auto">
              {panel}
            </aside>
          </ResizablePanel>
        )}
      </ResizablePanelGroup>
      <Sheet open={panelOpen && !isDesktop} onOpenChange={setPanelOpen}>
        <SheetContent className="overflow-y-auto" showCloseButton={false}>
          <SheetClose asChild><Button variant="ghost" size="sm" className="self-end">{en ? "Close" : "Cerrar"}</Button></SheetClose>
          <SheetHeader>
            <SheetTitle>{en ? "Your session" : "Tu sesión"}</SheetTitle>
            <SheetDescription>{en ? "Recommended path and activities." : "Ruta recomendada y actividades."}</SheetDescription>
          </SheetHeader>
          {panel}
        </SheetContent>
      </Sheet>
    </div>
  );
}
