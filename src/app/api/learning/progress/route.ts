import { handle } from "@/lib/learning/http";
import { getLearnerId } from "@/lib/learning/learner";
import { getProgress } from "@/lib/learning/orchestrator";

export async function GET() {
  return handle(async () => getProgress(await getLearnerId()));
}
