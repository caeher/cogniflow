import "server-only";
import { migrate } from "./migrations";
import { openPostgres } from "./postgres";
import { openSqlite } from "./sqlite";
import type { Db } from "./types";

export type { Db, Queryable } from "./types";

export type DbConfig = { DATABASE_URL?: string; SQLITE_PATH?: string };

/**
 * PostgreSQL si hay `DATABASE_URL`; si no, SQLite en un archivo local.
 * Un `DATABASE_URL` inválido o inaccesible es un error: pasar a SQLite en silencio repartiría los datos.
 */
export async function openDb(config: DbConfig): Promise<Db> {
  const url = config.DATABASE_URL?.trim();
  if (url && !/^postgres(ql)?:\/\//.test(url)) {
    throw new Error("DATABASE_URL debe empezar por postgres:// o postgresql://. Déjala vacía para usar SQLite.");
  }
  const db = url ? openPostgres(url) : openSqlite(config.SQLITE_PATH?.trim() || "data/cogniflow.db");
  try {
    await migrate(db);
  } catch (error) {
    await db.close();
    throw error;
  }
  return db;
}

// En desarrollo los módulos se recargan: la conexión se conserva fuera de ellos.
const shared = globalThis as typeof globalThis & { cogniflowDb?: Promise<Db> };

/** Conexión compartida del proceso. Vuelve a aplicar migraciones pendientes tras recargar módulos. */
export function getDb(): Promise<Db> {
  shared.cogniflowDb ??= openDb({ DATABASE_URL: process.env.DATABASE_URL, SQLITE_PATH: process.env.SQLITE_PATH }).catch((error) => {
    shared.cogniflowDb = undefined; // La siguiente petición vuelve a intentarlo.
    throw error;
  });
  return shared.cogniflowDb.then(async (db) => {
    await migrate(db);
    return db;
  });
}
