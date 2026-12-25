import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { parse } from "partial-json";
import { blockSchema, type Block } from "@/lib/genui/schema";
import { TUTOR_PROMPT, tutorOutput, type TutorContext } from "./prompts";

export type TutorChunk = { type: "text"; delta: string } | { type: "block"; block: Block } | { type: "reset" };

/** El modelo respondió, pero su salida no se puede usar. Repetir la petición puede funcionar. */
export class InvalidOutputError extends Error {}

export interface TutorProvider {
  /** Emite el texto según llega y cada bloque cuando está completo y validado. `reset` descarta lo emitido. */
  streamTurn(context: TutorContext, signal: AbortSignal): AsyncGenerator<TutorChunk>;
}

const DEFAULT_MODEL = "claude-opus-5-6";
const MAX_BLOCKS = 3;
const TIMEOUT = 90_000;

/** `null` si no hay clave: el orquestador usa entonces las lecciones preparadas. */
export function getProvider(): TutorProvider | null {
  const apiKey = process.env.LLM_API_KEY?.trim();
  if (!apiKey) return null;
  return createProvider(new Anthropic({ apiKey, timeout: TIMEOUT, maxRetries: 1 }), process.env.LLM_MODEL?.trim() || DEFAULT_MODEL);
}

export function createProvider(client: Anthropic, model: string): TutorProvider {
  return {
    async *streamTurn(context, signal) {
      const stream = await client.beta.messages.create(
        {
          model,
          max_tokens: 16_000,
          system: TUTOR_PROMPT,
          messages: [{ role: "user", content: JSON.stringify(context) }],
          output_config: { effort: "low", format: betaZodOutputFormat(tutorOutput) },
          // Si un clasificador rechaza la petición, la API la repite con el modelo de respaldo.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          stream: true,
        },
        { signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT)]) },
      );

      let json = "";
      let text = "";
      let blocks = 0;
      let stopReason: string | null = null;

      function* advance(complete: boolean): Generator<TutorChunk> {
        const output = readPartial(json);
        const nextText = typeof output.text === "string" ? output.text : "";
        // Una secuencia de escape a medias puede acortar el texto: se espera al siguiente fragmento.
        if (nextText.length > text.length && nextText.startsWith(text)) {
          yield { type: "text", delta: nextText.slice(text.length) };
          text = nextText;
        }
        const received = Array.isArray(output.blocks) ? output.blocks : [];
        // El último bloque puede estar a medias hasta que termine la respuesta.
        const ready = Math.min(complete ? received.length : received.length - 1, MAX_BLOCKS);
        for (; blocks < ready; blocks++) {
          const block = blockSchema.safeParse(received[blocks]);
          if (block.success) yield { type: "block", block: block.data };
          else console.warn("Bloque del modelo descartado:", block.error.issues[0]?.message);
        }
      }

      for await (const event of stream) {
        if (event.type === "content_block_start" && event.content_block.type === "text" && json) {
          // El modelo de respaldo empieza de nuevo.
          json = text = "";
          blocks = 0;
          yield { type: "reset" };
        } else if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          json += event.delta.text;
          yield* advance(false);
        } else if (event.type === "message_delta") {
          stopReason = event.delta.stop_reason;
        }
      }
      if (stopReason !== "end_turn") throw new InvalidOutputError(`Respuesta incompleta: ${stopReason}`);
      yield* advance(true);
      if (!text.trim()) throw new InvalidOutputError("Respuesta sin texto");
    },
  };
}

function readPartial(json: string): { text?: unknown; blocks?: unknown } {
  try {
    const value: unknown = parse(json);
    return typeof value === "object" && value !== null ? value : {};
  } catch {
    return {}; // Todavía no hay suficiente JSON.
  }
}
