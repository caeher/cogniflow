import { turnInput } from "@/lib/learning/contracts";
import { handleJson, streamEvents } from "@/lib/learning/http";
import { requireLearnerId } from "@/lib/learning/learner";
import { startTurn } from "@/lib/learning/orchestrator";

export const maxDuration = 200;

/** Respuesta en streaming: una línea JSON por cada `TurnEvent`. */
export async function POST(request: Request) {
  return handleJson(request, turnInput, async (input) => {
    const controller = new AbortController();
    request.signal.addEventListener("abort", () => controller.abort());
    return streamEvents(await startTurn(await requireLearnerId(), input, controller.signal), controller);
  });
}
