import { turnInput } from "@/lib/learning/contracts";
import { handleJson, streamEvents } from "@/lib/learning/http";
import { requireIdentity } from "@/lib/learning/auth";
import { startTurn } from "@/lib/learning/orchestrator";

export const maxDuration = 200;

/** Respuesta en streaming: una línea JSON por cada `TurnEvent`. */
export async function POST(request: Request) {
  return handleJson(request, turnInput, async (input) => {
    const controller = new AbortController();
    const signal = AbortSignal.any([request.signal, controller.signal]);
    const identity = await requireIdentity();
    return streamEvents(await startTurn(identity.learnerId, input, signal), controller);
  });
}
