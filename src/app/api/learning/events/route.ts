import { eventInput } from "@/lib/learning/contracts";
import { handleJson } from "@/lib/learning/http";
import { requireIdentity } from "@/lib/learning/auth";
import { handleEvent } from "@/lib/learning/orchestrator";

export async function POST(request: Request) {
  return handleJson(request, eventInput, async (event) => handleEvent((await requireIdentity()).learnerId, event));
}
