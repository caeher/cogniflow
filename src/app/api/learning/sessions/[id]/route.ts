import { handle } from "@/lib/learning/http";
import { requireLearnerId } from "@/lib/learning/learner";
import { getSession } from "@/lib/learning/orchestrator";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handle(async () => getSession(await requireLearnerId(), id));
}
