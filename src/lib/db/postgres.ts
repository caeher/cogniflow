import "server-only";
import { Pool, type PoolClient } from "pg";
import type { Db, Queryable, SqlValue } from "./types";

export function openPostgres(connectionString: string, max = 10): Db {
  const pool = new Pool({ connectionString, max, connectionTimeoutMillis: 10_000 });
  // Sin este controlador, un corte en una conexión inactiva cerraría el proceso.
  pool.on("error", (error) => console.error("Conexión inactiva de PostgreSQL perdida:", error.message));

  const on = (target: Pool | PoolClient): Queryable => ({
    async query<T>(sql: string, params: SqlValue[] = []) {
      return (await target.query(sql, params)).rows as T[];
    },
  });

  return {
    kind: "postgres",
    query: on(pool).query,
    async transaction(run) {
      const client = await pool.connect();
      let broken: Error | undefined;
      try {
        await client.query("BEGIN");
        const result = await run(on(client));
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK").catch((failure: Error) => (broken = failure));
        throw error;
      } finally {
        client.release(broken);
      }
    },
    close: () => pool.end(),
  };
}
