/** Filas tal como las devuelve la base de datos: solo textos, números y nulos. */
export type SqlValue = string | number | null;

export interface Queryable {
  /** SQL común a SQLite y PostgreSQL, con parámetros `$1`, `$2`… */
  query<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
}

export interface Db extends Queryable {
  readonly kind: "sqlite" | "postgres";
  /** Confirma si `run` termina y revierte si lanza un error. Dentro de `run`, usa solo `tx`. */
  transaction<T>(run: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
