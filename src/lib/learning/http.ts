import "server-only";
import type { z } from "zod";
import type { TurnEvent } from "./contracts";
import { RequestError } from "./errors";

const noStore = { "Cache-Control": "no-store" };
const fail = (status: number, error: string) => Response.json({ error }, { status, headers: noStore });

/** Valida el cuerpo JSON, ejecuta la acción y traduce los errores a HTTP. */
export async function handleJson<T extends z.ZodType>(
  request: Request,
  schema: T,
  action: (input: z.infer<T>) => Promise<unknown>,
): Promise<Response> {
  const origin = request.headers.get("origin");
  const appUrl = process.env.APP_URL?.trim();
  if (origin && origin !== new URL(request.url).origin && (!appUrl || origin !== new URL(appUrl).origin)) {
    return fail(403, "Origen de la solicitud no permitido");
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return fail(415, "Se requiere application/json");
  }
  const body: unknown = await request.json().catch(() => undefined);
  const input = schema.safeParse(body);
  if (!input.success) return fail(400, "La solicitud no es válida");
  return handle(() => action(input.data));
}

/** Si la acción devuelve una `Response`, se envía tal cual. */
export async function handle(action: () => Promise<unknown>): Promise<Response> {
  try {
    const result = await action();
    if (result instanceof Response) return result;
    return result === null ? fail(404, "No encontrado") : Response.json(result, { headers: noStore });
  } catch (error) {
    if (error instanceof RequestError) return fail(error.status, error.message);
    console.error(error);
    return fail(500, "Error interno");
  }
}

/** Envía cada evento como una línea JSON en cuanto se produce. Cancelar la respuesta aborta `controller`. */
export function streamEvents(events: AsyncGenerator<TurnEvent>, controller: AbortController): Response {
  const encoder = new TextEncoder();
  const line = (event: TurnEvent) => encoder.encode(`${JSON.stringify(event)}\n`);
  const body = new ReadableStream<Uint8Array>({
    async pull(stream) {
      try {
        const { value, done } = await events.next();
        if (done) stream.close();
        else stream.enqueue(line(value));
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error(error);
        stream.enqueue(line({ type: "error", error: "No se pudo completar la respuesta" }));
        stream.close();
      }
    },
    async cancel() {
      controller.abort();
      await events.return(undefined);
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
