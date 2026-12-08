import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type RunSummary = {
  id: string;
  completedAt: string;
  succeeded: number;
  skipped: number;
};

function storagePath() {
  return resolve(process.env.SHADEFLOW_HISTORY_PATH ?? '.shadeflow/run-history.sqlite');
}

export function openRunHistory(path = storagePath()) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const database = new DatabaseSync(path);
  try {
    database.exec(`
      PRAGMA busy_timeout = 2000;
      CREATE TABLE IF NOT EXISTS run_summaries (
        sequence INTEGER PRIMARY KEY,
        id TEXT UNIQUE NOT NULL,
        completedAt TEXT NOT NULL,
        succeeded INTEGER NOT NULL,
        skipped INTEGER NOT NULL
      );
    `);
  } catch (error) {
    database.close();
    throw error;
  }

  return {
    record(succeeded: number, skipped: number): RunSummary {
      const run = { id: randomUUID(), completedAt: new Date().toISOString(), succeeded, skipped };
      database.exec('BEGIN IMMEDIATE');
      try {
        database.prepare('INSERT INTO run_summaries (id, completedAt, succeeded, skipped) VALUES (?, ?, ?, ?)')
          .run(run.id, run.completedAt, succeeded, skipped);
        database.exec(`
          DELETE FROM run_summaries WHERE sequence <= (
            SELECT sequence FROM run_summaries ORDER BY sequence DESC LIMIT 1 OFFSET 100
          );
          COMMIT;
        `);
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
      return run;
    },
    list(): RunSummary[] {
      return database.prepare(
        'SELECT id, completedAt, succeeded, skipped FROM run_summaries ORDER BY sequence DESC LIMIT 100',
      ).all() as RunSummary[];
    },
    close() {
      database.close();
    },
  };
}
