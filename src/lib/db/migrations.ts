import "server-only";
import type { Db } from "./types";

/**
 * Esquema válido en SQLite y PostgreSQL: fechas ISO 8601 y JSON se guardan como TEXT.
 * No edites una migración publicada; añade otra al final.
 * `learning/questions` administra las respuestas privadas de las preguntas generadas y anteriores.
 */
const migrations: string[][] = [
  [
    `CREATE TABLE learners (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL
    )`,
    `CREATE TABLE sessions (
      id TEXT PRIMARY KEY,
      learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
      goal TEXT NOT NULL,
      goal_concept TEXT NOT NULL,
      language TEXT NOT NULL CHECK (language IN ('es', 'en')),
      minutes INTEGER,
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX sessions_by_learner ON sessions (learner_id, created_at)`,
    `CREATE TABLE messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      seq INTEGER NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
      text TEXT NOT NULL,
      presentation TEXT,
      origin TEXT CHECK (origin IN ('model', 'curated')),
      created_at TEXT NOT NULL,
      UNIQUE (session_id, seq)
    )`,
    `CREATE TABLE activities (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      concept TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('quiz', 'flashcard', 'gradient')),
      question_id TEXT,
      created_at TEXT NOT NULL,
      CHECK (type <> 'quiz' OR question_id IS NOT NULL)
    )`,
    `CREATE INDEX activities_by_session ON activities (session_id)`,
    `CREATE TABLE attempts (
      id TEXT PRIMARY KEY,
      activity_id TEXT NOT NULL UNIQUE REFERENCES activities(id) ON DELETE CASCADE,
      learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
      concept TEXT NOT NULL,
      question_id TEXT NOT NULL,
      option_id TEXT NOT NULL,
      result TEXT NOT NULL CHECK (result IN ('correct', 'correct_with_hint', 'incorrect')),
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX attempts_by_learner ON attempts (learner_id, created_at)`,
    `CREATE TABLE mastery (
      learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
      concept TEXT NOT NULL,
      score DOUBLE PRECISION NOT NULL CHECK (score >= 0 AND score <= 1),
      evidence_count INTEGER NOT NULL CHECK (evidence_count >= 0),
      last_reviewed_at TEXT NOT NULL,
      PRIMARY KEY (learner_id, concept)
    )`,
    `CREATE TABLE learning_events (
      event_id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      payload TEXT NOT NULL,
      result TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
  ],
  [
    `CREATE TABLE accounts (
      learner_id TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      onboarded INTEGER NOT NULL DEFAULT 0 CHECK (onboarded IN (0, 1)),
      onboarding_session_id TEXT REFERENCES sessions(id) ON DELETE SET NULL,
      language TEXT NOT NULL DEFAULT 'es' CHECK (language IN ('es', 'en')),
      show_reasons INTEGER NOT NULL DEFAULT 1 CHECK (show_reasons IN (0, 1))
    )`,
    `CREATE TABLE account_sessions (
      token_hash TEXT PRIMARY KEY,
      learner_id TEXT NOT NULL REFERENCES accounts(learner_id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    )`,
    `CREATE INDEX account_sessions_by_learner ON account_sessions (learner_id)`,
    `CREATE TABLE password_resets (
      token_hash TEXT PRIMARY KEY,
      learner_id TEXT NOT NULL REFERENCES accounts(learner_id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    )`,
    `CREATE INDEX password_resets_by_learner ON password_resets (learner_id)`,
    `CREATE TABLE request_limits (
      scope TEXT NOT NULL,
      subject TEXT NOT NULL,
      window_start TEXT NOT NULL,
      hits INTEGER NOT NULL,
      PRIMARY KEY (scope, subject)
    )`,
    `ALTER TABLE sessions ADD COLUMN declared_level TEXT`,
    `ALTER TABLE activities ADD COLUMN diagnostic_position INTEGER`,
  ],
  [
    `ALTER TABLE sessions ADD COLUMN curriculum TEXT`,
    `ALTER TABLE sessions ADD COLUMN diagnostic_skipped INTEGER NOT NULL DEFAULT 0 CHECK (diagnostic_skipped IN (0, 1))`,
    `CREATE TABLE generated_questions (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      content TEXT NOT NULL
    )`,
  ],
  [
    `CREATE INDEX attempts_by_question ON attempts (learner_id, question_id)`,
  ],
];

export async function migrate(db: Db) {
  await db.transaction(async (tx) => {
    // En SQLite basta con BEGIN IMMEDIATE; en PostgreSQL pueden arrancar varios procesos a la vez.
    if (db.kind === "postgres") await tx.query("SELECT pg_advisory_xact_lock(726354)");
    await tx.query("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)");
    const [{ current }] = await tx.query<{ current: number }>("SELECT COALESCE(MAX(version), 0) AS current FROM schema_migrations");
    for (let version = current; version < migrations.length; version++) {
      for (const statement of migrations[version]) await tx.query(statement);
      await tx.query("INSERT INTO schema_migrations (version, applied_at) VALUES ($1, $2)", [version + 1, new Date().toISOString()]);
    }
  });
}
