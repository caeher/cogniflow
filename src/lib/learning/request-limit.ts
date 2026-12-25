import "server-only";
import type { Queryable } from "@/lib/db";

/** Cada incremento y la comprobación del límite son atómicos, también entre procesos. */
export async function takeRequest(
  db: Queryable,
  scope: string,
  subject: string,
  windowMs: number,
  limit: number,
): Promise<boolean> {
  const now = Date.now();
  const boundary = new Date(now - windowMs).toISOString();
  const [allowed] = await db.query(
    `INSERT INTO request_limits (scope, subject, window_start, hits) VALUES ($1, $2, $3, 1)
     ON CONFLICT (scope, subject) DO UPDATE SET
       hits = CASE WHEN request_limits.window_start <= $4 THEN 1 ELSE request_limits.hits + 1 END,
       window_start = CASE WHEN request_limits.window_start <= $4 THEN excluded.window_start ELSE request_limits.window_start END
     WHERE request_limits.window_start <= $4 OR request_limits.hits < $5
     RETURNING hits`,
    [scope, subject, new Date(now).toISOString(), boundary, limit],
  );
  return Boolean(allowed);
}
