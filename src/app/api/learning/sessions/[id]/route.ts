import { handle } from "@/lib/learning/http";
import { requireIdentity } from "@/lib/learning/auth";
import { getSession } from "@/lib/learning/orchestrator";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handle(async () => getSession((await requireIdentity()).learnerId, id));
}
