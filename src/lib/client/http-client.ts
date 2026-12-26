import type { CreateSessionResult, EventResult, TurnEvent, TurnResult } from "@/lib/learning/contracts";
import type { AccountState } from "@/lib/learning/account-contracts";
import { LearningClientError, type LearningClient, type PartialTurn } from "./types";

async function post(path: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  const response = await fetch(`/api/learning/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    const message = typeof result?.error === "string" ? result.error : "No pudimos completar la solicitud.";
    throw new LearningClientError(response.status, message);
  }
  return response;
}

const postJson = async <T>(path: string, body: unknown): Promise<T> => (await post(path, body)).json();

export const httpClient: LearningClient = {
  sendAccountAction: (input) => postJson<{ state: AccountState | null }>("account", input),
  createSession: (input) => postJson<CreateSessionResult>("sessions", input),
  skipDiagnostic: async (sessionId) => { await postJson(`sessions/${sessionId}`, { action: "diagnostic.skip" }); },
  sendEvent: (sessionId, action) =>
    postJson<EventResult>("events", { ...action, sessionId, eventId: crypto.randomUUID() }),
  sendTurn: async (input, onProgress, signal) => readTurn(await post("turns", input, signal), onProgress),
};

/** Lee una respuesta NDJSON de `POST /turns`. */
export async function readTurn(response: Response, onProgress: (partial: PartialTurn) => void): Promise<TurnResult> {
  if (!response.body) throw new Error("La API no devolvió contenido");
  let partial: PartialTurn = { text: "", blocks: [] };
  for await (const event of readLines(response.body)) {
    switch (event.type) {
      case "text":
        partial = { ...partial, text: partial.text + event.delta };
        break;
      case "block":
        partial = { ...partial, blocks: [...partial.blocks, event.block] };
        break;
      case "reset":
        partial = { text: "", blocks: [] };
        break;
      case "done":
        return { message: event.message, plan: event.plan, mastery: event.mastery };
      case "error":
        throw new Error(event.error);
    }
    onProgress(partial);
  }
  throw new Error("La respuesta se cortó antes de terminar");
}

async function* readLines(body: ReadableStream<Uint8Array>): AsyncGenerator<TurnEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) if (line) yield JSON.parse(line) as TurnEvent;
      if (done) return;
    }
  } finally {
    void reader.cancel().catch(() => undefined);
  }
}
