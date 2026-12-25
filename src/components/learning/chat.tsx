"use client";

import { useEffect, useRef, type Ref } from "react";
import { AiConversation, AiMessage, AiPromptInput, Button } from "ues-ui";
import type { OnLearningEvent } from "@/components/activities/types";
import { Mark } from "@/components/layout/mark";
import { Markdown } from "@/components/markdown";
import type { Message } from "@/lib/learning/types";
import { ActivityRenderer } from "./activity-renderer";

type Props = {
  messages: Message[];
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

/** Ancla de un bloque dentro de la conversación. */
export const blockAnchor = (messageId: string, index: number) => `actividad-${messageId}-${index}`;

export function TutorChat(props: Props) {
  const { messages, streaming, busy, draft, onDraftChange, inputRef, send, stop, onRetry, onContinue, onEvent } = props;
  const conversation = useRef<HTMLDivElement>(null);

  // AiConversation baja al final al montarse; una lección se lee desde el principio.
  useEffect(() => {
    conversation.current?.querySelector('[role="log"]')?.scrollTo({ top: 0 });
  }, []);

  return (
    <AiConversation
      ref={conversation}
      label="Tutor CogniFlow"
      className="h-full"
      autoScroll={messages.length > 2 || busy}
      input={
        <AiPromptInput
          label="Mensaje para el tutor"
          placeholder="Pregunta algo sobre este concepto"
          value={draft}
          onChange={onDraftChange}
          inputRef={inputRef}
          status={streaming ? "streaming" : busy ? "submitted" : "idle"}
          onSubmit={send}
          onStop={stop}
        />
      }
    >
      {[...messages, ...(streaming ? [streaming] : [])].map((message) => (
        <AiMessage
          key={message.id}
          role={message.role}
          {...(message.role === "assistant" && { name: "Tutor", avatar: tutorAvatar })}
        >
          {message.role === "user" ? (
            message.text
          ) : (
            <div className="grid min-w-0 gap-5">
              <Markdown streaming={message === streaming}>{message.text}</Markdown>
              {message.origin === "curated" && (
                <p className="text-xs text-subtle-foreground">Material preparado de antemano, no generado por IA.</p>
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
      {busy && !streaming && <AiMessage role="assistant" name="Tutor" avatar={tutorAvatar} thinking="Preparando respuesta" />}
      {onRetry && (
        <AiMessage role="error" onRetry={onRetry}>
          No pudimos obtener respuesta. Puedes intentarlo de nuevo sin perder nada.
        </AiMessage>
      )}
      {onContinue && (
        <div>
          <Button variant="outline" onClick={onContinue}>
            Siguiente actividad
          </Button>
        </div>
      )}
    </AiConversation>
  );
}
