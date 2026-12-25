import { createSessionInput } from "@/lib/learning/contracts";
import { handleJson } from "@/lib/learning/http";
import { ensureLearnerId } from "@/lib/learning/learner";
import { createSession } from "@/lib/learning/orchestrator";

export async function POST(request: Request) {
  return handleJson(request, createSessionInput, async (input) => createSession(await ensureLearnerId(), input));
}
