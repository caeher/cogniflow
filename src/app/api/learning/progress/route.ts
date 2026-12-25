import { handle } from "@/lib/learning/http";
import { requireIdentity } from "@/lib/learning/auth";
import { getProgress } from "@/lib/learning/orchestrator";

export async function GET() {
  return handle(async () => getProgress((await requireIdentity()).learnerId));
}
