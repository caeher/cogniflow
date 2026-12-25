import "server-only";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import type { Db, Queryable, SqlValue } from "./types";

export function openSqlite(path: string): Db {
  if (path !== ":memory:") mkdirSync(dirname(resolve(/* turbopackIgnore: true */ path)), { recursive: true });
  const connection = new Database(path);
  connection.pragma("journal_mode = WAL");
  connection.pragma("foreign_keys = ON");
  connection.pragma("busy_timeout = 5000");

  const direct: Queryable = {
    async query<T>(sql: string, params: SqlValue[] = []) {
      // SQLite trata `$1` como parámetro con nombre: se pasa a `?`, repitiendo el valor si hace falta.
      const values: SqlValue[] = [];
      const statement = connection.prepare(
        sql.replace(/\$(\d+)/g, (_match, index) => {
          values.push(params[Number(index) - 1]);
          return "?";
        }),
      );
      if (statement.reader) return statement.all(values) as T[];
      statement.run(values);
      return [];
    },
  };

  // Hay una sola conexión: sin turnos, otra petición podría colarse en una transacción abierta.
  let queue: Promise<unknown> = Promise.resolve();
  function exclusive<T>(run: () => Promise<T>): Promise<T> {
    const result = queue.then(run);
    queue = result.catch(() => undefined);
    return result;
  }

  return {
    kind: "sqlite",
    query: (sql, params) => exclusive(() => direct.query(sql, params)),
    transaction: (run) =>
      exclusive(async () => {
        connection.exec("BEGIN IMMEDIATE");
        try {
          const result = await run(direct);
          connection.exec("COMMIT");
          return result;
        } catch (error) {
          if (connection.inTransaction) connection.exec("ROLLBACK");
          throw error;
        }
      }),
    close: () => exclusive(async () => void connection.close()),
  };
}
