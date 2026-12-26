import { z } from "zod";
import { handle, handleJson } from "@/lib/learning/http";
import { requireIdentity } from "@/lib/learning/auth";
import { getSession, skipDiagnostic } from "@/lib/learning/orchestrator";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handle(async () => getSession((await requireIdentity()).learnerId, id));
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handleJson(request, z.strictObject({ action: z.literal("diagnostic.skip") }), async () =>
    skipDiagnostic((await requireIdentity()).learnerId, id),
  );
}
