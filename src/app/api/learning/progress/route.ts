import { handle } from "@/lib/learning/http";
import { requireIdentity } from "@/lib/learning/auth";
import { getProgress } from "@/lib/learning/orchestrator";
import { parsePage } from "@/lib/pagination";

export async function GET(request: Request) {
  const pages = new URL(request.url).searchParams.getAll("respuestas");
  return handle(async () => getProgress((await requireIdentity()).learnerId, parsePage(pages.length === 1 ? pages[0] : undefined)));
}
