import { createSessionInput } from "@/lib/learning/contracts";
import { handleJson } from "@/lib/learning/http";
import { requireIdentity } from "@/lib/learning/auth";
import { createSession } from "@/lib/learning/orchestrator";

export async function POST(request: Request) {
  return handleJson(request, createSessionInput, async (input) => createSession((await requireIdentity()).learnerId, input));
}
