"use client";

import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { AiConversation, AiMessage, AiPromptInput, Button, TextareaField } from "ues-ui";
import type { OnLearningEvent } from "@/components/activities/types";
import { Mark } from "@/components/layout/mark";
import { Markdown } from "@/components/markdown";
import type { Language, Message } from "@/lib/learning/types";
import { useLocale } from "@/lib/i18n/client";
import { ActivityRenderer } from "./activity-renderer";

type Props = {
  messages: Message[];
  language: Language;
  /** Turno que se está generando. Al terminar pasa a `messages` con el mismo id. */
  streaming?: Message;
  busy: boolean;
  draft: string;
  onDraftChange: (text: string) => void;
  inputRef: Ref<HTMLTextAreaElement>;
  send: (text: string) => void;
  stop: () => void;
  onRetry?: () => void;
  /** Pide la siguiente actividad de la ruta. */
  onContinue?: () => void;
  onEvent: OnLearningEvent;
};

const tutorAvatar = (
  <span className="grid size-6 shrink-0 place-items-center rounded-md bg-sidebar text-white">
    <Mark className="size-4" />
  </span>
);

function EnglishConversation({ children, input, autoScroll }: { children: ReactNode; input: ReactNode; autoScroll: boolean }) {
  const log = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const [showBottom, setShowBottom] = useState(false);
  useEffect(() => {
    const element = log.current;
    if (!element) return;
    const observer = new MutationObserver(() => {
      if (autoScroll && pinned.current) element.scrollTop = element.scrollHeight;
    });
    observer.observe(element, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [autoScroll]);
  return <div className="relative flex h-full min-h-0 flex-col bg-background">
    <div ref={log} role="log" aria-live="polite" aria-label="CogniFlow tutor" className="min-h-0 flex-1 overflow-auto" onScroll={(event) => {
      const element = event.currentTarget;
      pinned.current = element.scrollHeight - element.scrollTop - element.clientHeight <= 48;
      setShowBottom(!pinned.current);
    }}>
      <div className="mx-auto flex max-w-[680px] flex-col gap-6 px-5 py-6">{children}</div>
    </div>
    <div className="relative mx-auto w-full max-w-[680px] px-5 pb-5">
      {showBottom && <Button type="button" variant="secondary" size="sm" className="absolute bottom-full left-1/2 -translate-x-1/2" onClick={() => log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" })}>Go to bottom</Button>}
      {input}
    </div>
  </div>;
}

/** Ancla de un bloque dentro de la conversación. */
export const blockAnchor = (messageId: string, index: number) => `actividad-${messageId}-${index}`;

export function TutorChat(props: Props) {
  const en = useLocale().locale === "en";
  const { language, messages, streaming, busy, draft, onDraftChange, inputRef, send, stop, onRetry, onContinue, onEvent } = props;
  const conversation = useRef<HTMLDivElement>(null);

  // AiConversation baja al final al montarse; una lección se lee desde el principio.
  useEffect(() => {
    conversation.current?.querySelector('[role="log"]')?.scrollTo({ top: 0 });
  }, []);

  const input = (
        en ? <form className="grid gap-2 p-3" onSubmit={(event) => { event.preventDefault(); if (!busy && draft.trim()) send(draft); }}>
          <TextareaField label="Message to the tutor" placeholder="Ask about this concept" value={draft} onChange={(event) => onDraftChange(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (!busy && draft.trim()) send(draft); } }} ref={inputRef} />
          {busy ? <Button type="button" onClick={stop}>Stop</Button> : <Button type="submit" disabled={!draft.trim()}>Send</Button>}
        </form> : <AiPromptInput
          label={en ? "Message to the tutor" : "Mensaje para el tutor"}
          placeholder={en ? "Ask about this concept" : "Pregunta algo sobre este concepto"}
          value={draft}
          onChange={onDraftChange}
          inputRef={inputRef}
          status={streaming ? "streaming" : busy ? "submitted" : "idle"}
          onSubmit={send}
          onStop={stop}
        />
  );
  const content = <>
      {[...messages, ...(streaming ? [streaming] : [])].map((message) => (
        <AiMessage
          key={message.id}
          role={message.role}
          {...(message.role === "assistant" && { name: "Tutor", avatar: tutorAvatar })}
        >
          {message.role === "user" ? (
            <span lang={language}>{message.text}</span>
          ) : (
            <div className="grid min-w-0 gap-5">
              <div lang={language}><Markdown streaming={message === streaming}>{message.text}</Markdown></div>
              {message.origin === "curated" && (
                <p className="text-xs text-subtle-foreground">{en ? "Prepared material, not AI-generated." : "Material preparado de antemano, no generado por IA."}</p>
              )}
              {message.presentation?.blocks.map((block, index) => (
                <div key={index} id={blockAnchor(message.id, index)} tabIndex={-1} className="min-w-0 scroll-mt-4 outline-none">
                  <ActivityRenderer block={block} onEvent={onEvent} />
                </div>
              ))}
            </div>
          )}
        </AiMessage>
      ))}
      {busy && !streaming && <AiMessage role="assistant" name="Tutor" avatar={tutorAvatar} thinking={en ? "Preparing response" : "Preparando respuesta"} />}
      {onRetry && (
        <AiMessage role="error">
          {en ? "Could not get a response. You can try again without losing anything." : "No pudimos obtener respuesta. Puedes intentarlo de nuevo sin perder nada."}
          <div><Button variant="outline" size="sm" onClick={onRetry}>{en ? "Try again" : "Reintentar"}</Button></div>
        </AiMessage>
      )}
      {onContinue && (
        <div>
          <Button variant="outline" onClick={onContinue}>
            {en ? "Next activity" : "Siguiente actividad"}
          </Button>
        </div>
      )}
    </>;
  return en ? <EnglishConversation input={input} autoScroll={messages.length > 2 || busy}>{content}</EnglishConversation> : (
    <AiConversation ref={conversation} label="Tutor CogniFlow" className="h-full" autoScroll={messages.length > 2 || busy} input={input}>{content}</AiConversation>
  );
}
