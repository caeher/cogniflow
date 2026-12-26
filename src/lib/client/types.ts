import type { Block } from "@/lib/genui/schema";
import type { AccountAction, AccountState } from "@/lib/learning/account-contracts";
import type { CreateSessionInput, CreateSessionResult, EventResult, LearningAction, TurnInput, TurnResult } from "@/lib/learning/contracts";

export class LearningClientError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** Turno a medio generar: el texto recibido y los bloques ya completos. */
export type PartialTurn = { text: string; blocks: Block[] };

/** Lo único que la interfaz conoce del backend. */
export interface LearningClient {
  sendAccountAction(input: AccountAction): Promise<{ state: AccountState | null }>;
  createSession(input: CreateSessionInput): Promise<CreateSessionResult>;
  skipDiagnostic(sessionId: string): Promise<void>;
  sendEvent(sessionId: string, action: LearningAction): Promise<EventResult>;
  /** Llama a `onProgress` mientras llega la respuesta y termina con el turno guardado. */
  sendTurn(input: TurnInput, onProgress: (partial: PartialTurn) => void, signal: AbortSignal): Promise<TurnResult>;
}
