import { eventInput } from "@/lib/learning/contracts";
import { handleJson } from "@/lib/learning/http";
import { requireLearnerId } from "@/lib/learning/learner";
import { handleEvent } from "@/lib/learning/orchestrator";

export async function POST(request: Request) {
  return handleJson(request, eventInput, async (event) => handleEvent(await requireLearnerId(), event));
}
