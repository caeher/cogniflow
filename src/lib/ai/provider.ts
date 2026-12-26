import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { parse, Allow } from "partial-json";
import { z } from "zod";
import { blockSchema, type Block } from "@/lib/genui/schema";
import type { CreateSessionInput } from "@/lib/learning/contracts";
import { validModelQuestion, type ModelQuestion } from "@/lib/learning/questions";
import { CURRICULUM_PROMPT, curriculumOutput } from "./curriculum";
import { TUTOR_PROMPT, tutorOutput, type TutorContext } from "./prompts";

export type TutorChunk = { type: "text"; delta: string } | { type: "block"; block: Block } | { type: "reset" } |
  { type: "assessment"; question: ModelQuestion };

type CurriculumContext = Pick<CreateSessionInput, "goal" | "language" | "minutes"> & {
  declaredLevel: NonNullable<CreateSessionInput["onboarding"]>["level"] | null;
};
type ModelContext = TutorContext | CurriculumContext;

/** El modelo respondió, pero su salida no se puede usar. Repetir la petición puede funcionar. */
export class InvalidOutputError extends Error {}

export interface TutorProvider {
  generateCurriculum(context: CurriculumContext, signal: AbortSignal): Promise<unknown>;
  /** Emite el texto según llega y cada bloque cuando está completo y validado. `reset` descarta lo emitido. */
  streamTurn(context: TutorContext, signal: AbortSignal): AsyncGenerator<TutorChunk>;
}

const MAX_BLOCKS = 3;
const TIMEOUT = 90_000;
const openAIEffort = z.enum(["none", "minimal", "low", "medium", "high", "xhigh", "max"], {
  error: "OPENAI_REASONING_EFFORT debe ser none, minimal, low, medium, high, xhigh o max.",
});
type ReasoningEffort = z.infer<typeof openAIEffort>;

/** `null` si la instalación no tiene clave de modelo. */
export function getProvider(): TutorProvider | null {
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    const configuredEffort = process.env.OPENAI_REASONING_EFFORT?.trim();
    const effort = configuredEffort ? openAIEffort.parse(configuredEffort) : undefined;
    const client = new OpenAI({ apiKey: openaiKey, timeout: TIMEOUT, maxRetries: 1 });
    return createOpenAIProvider(client, process.env.OPENAI_MODEL?.trim() || "gpt-5.4-mini", effort);
  }
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim() || process.env.LLM_API_KEY?.trim();
  if (!apiKey) return null;
  const model = process.env.ANTHROPIC_MODEL?.trim() || process.env.LLM_MODEL?.trim() || "claude-opus-5-6";
  return createProvider(new Anthropic({ apiKey, timeout: TIMEOUT, maxRetries: 1 }), model);
}

export function createOpenAIProvider(client: OpenAI, model: string, effort?: ReasoningEffort): TutorProvider {
  async function* readResponse(context: ModelContext, signal: AbortSignal): AsyncGenerator<JsonChunk> {
    const tutoring = "task" in context;
    const options = { signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT)]) };
    const request = (level?: ReasoningEffort) => client.responses.create(
      {
        model,
        instructions: tutoring ? TUTOR_PROMPT : CURRICULUM_PROMPT,
        input: JSON.stringify(context),
        text: { format: tutoring ? zodTextFormat(tutorOutput, "tutor_turn") : zodTextFormat(curriculumOutput, "curriculum") },
        ...(level && { reasoning: { effort: level } }),
        // La API incluye los tokens de razonamiento en el límite de salida.
        max_output_tokens: !level || level === "none" ? (tutoring ? 5000 : 8000) : 25_000,
        store: false,
        stream: true,
      },
      options,
    );
    const stream = await request(effort).catch((error: unknown) => {
      // OPENAI_MODEL puede apuntar a un modelo con otros niveles de esfuerzo.
      if (effort && error instanceof OpenAI.BadRequestError &&
        (error.param === "reasoning.effort" || error.param === "reasoning") &&
        (error.code === "unsupported_value" || error.code === "unsupported_parameter")) {
        console.warn(`El nivel ${effort} es incompatible con ${model}. Se usará el esfuerzo predeterminado.`);
        return request();
      }
      throw error;
    });
    for await (const event of stream) {
      switch (event.type) {
        case "response.output_text.delta":
          yield { delta: event.delta };
          break;
        case "response.completed":
          return;
        case "response.refusal.delta":
        case "response.refusal.done":
        case "response.incomplete":
          throw new InvalidOutputError(`Respuesta incompleta de OpenAI: ${event.type}`);
        case "response.failed":
        case "error":
          throw new Error(`Error de OpenAI: ${event.type}`);
      }
    }
    throw new InvalidOutputError("OpenAI cerró la respuesta antes de completarla");
  }
  return providerFromReader(readResponse);
}

export function createProvider(client: Anthropic, model: string): TutorProvider {
  async function* readResponse(context: ModelContext, signal: AbortSignal): AsyncGenerator<JsonChunk> {
    const tutoring = "task" in context;
    const stream = await client.beta.messages.create(
      {
        model,
        max_tokens: 16_000,
        system: tutoring ? TUTOR_PROMPT : CURRICULUM_PROMPT,
        messages: [{ role: "user", content: JSON.stringify(context) }],
        output_config: { format: tutoring ? betaZodOutputFormat(tutorOutput) : betaZodOutputFormat(curriculumOutput) },
        stream: true,
      },
      { signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT)]) },
    );

    let started = false;
    let stopReason: string | null = null;
    for await (const event of stream) {
      if (event.type === "content_block_start" && event.content_block.type === "text" && started) {
        // El modelo de respaldo empieza de nuevo.
        yield { type: "reset" };
      } else if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        started = true;
        yield { delta: event.delta.text };
      } else if (event.type === "message_delta") {
        stopReason = event.delta.stop_reason;
      }
    }
    if (stopReason !== "end_turn") throw new InvalidOutputError(`Respuesta incompleta: ${stopReason}`);
  }
  return providerFromReader(readResponse);
}

type JsonChunk = { delta: string } | { type: "reset" };

function providerFromReader(read: (context: ModelContext, signal: AbortSignal) => AsyncIterable<JsonChunk>): TutorProvider {
  return {
    async generateCurriculum(context, signal) {
      let json = "";
      for await (const chunk of read(context, signal)) json = "delta" in chunk ? json + chunk.delta : "";
      return readJson(json, true);
    },
    streamTurn: (context, signal) => parseTutorStream(read(context, signal)),
  };
}

async function* parseTutorStream(chunks: AsyncIterable<JsonChunk>): AsyncGenerator<TutorChunk> {
  let json = "";
  let text = "";
  let blocks = 0;

  function* advance(output: { text?: unknown; blocks?: unknown }, complete: boolean): Generator<TutorChunk> {
    const nextText = typeof output.text === "string" ? output.text : "";
    if (nextText.length > text.length && nextText.startsWith(text)) {
      yield { type: "text", delta: nextText.slice(text.length) };
      text = nextText;
    }
    const received = Array.isArray(output.blocks) ? output.blocks : [];
    // El último bloque puede estar a medias hasta que termine la respuesta.
    const ready = Math.min(complete ? received.length : received.length - 1, MAX_BLOCKS);
    for (; blocks < ready; blocks++) {
      // La salida del modelo solo permite estos bloques y no acepta IDs del servidor.
      const candidate = tutorOutput.shape.blocks.element.safeParse(received[blocks]);
      const block = candidate.success && blockSchema.safeParse(candidate.data);
      if (block && block.success) yield { type: "block", block: block.data };
      else console.warn("Bloque del tutor descartado.");
    }
  }

  for await (const chunk of chunks) {
    if ("delta" in chunk) {
      json += chunk.delta;
      yield* advance(readJson(json, false), false);
    } else {
      json = text = "";
      blocks = 0;
      yield chunk;
    }
  }
  const output = readJson(json, true);
  if (typeof output.text !== "string" || !output.text.trim() || !output.text.startsWith(text) || !Array.isArray(output.blocks)) {
    throw new InvalidOutputError("Respuesta del tutor sin texto o bloques válidos");
  }
  yield* advance(output, true);
  const assessment = validModelQuestion.safeParse(output.assessment);
  if (assessment.success) yield { type: "assessment", question: assessment.data };
}

function readJson(json: string, complete: boolean): { text?: unknown; blocks?: unknown; assessment?: unknown } {
  try {
    const value: unknown = complete ? JSON.parse(json) : parse(json, Allow.OBJ | Allow.ARR | Allow.STR);
    return typeof value === "object" && value !== null ? value : {};
  } catch {
    return {}; // Todavía no hay suficiente JSON.
  }
}
