import { pool } from '../db';
import { ensureSystemSettingsTable } from '../services/systemSettings';
import { startAIVideoWorker } from '../services/aiVideoService';
import {
  ensureAIVideoTables,
  ensureDestinationCoverSchema,
  ensureDiarySchema,
  ensureFoodRatingsTable,
  ensureFoodSchema,
} from './runtimeMigrations';

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function waitForDatabase(maxAttempts = 30, delayMs = 2000): Promise<void> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await pool.execute('SELECT 1');
      if (attempt > 1) {
        console.log(`Database connected on attempt ${attempt}/${maxAttempts}`);
      }
      return;
    } catch (err) {
      lastError = err;
      console.warn(`Database not ready (attempt ${attempt}/${maxAttempts}), retrying in ${delayMs}ms...`);
      await sleep(delayMs);
    }
  }
  throw lastError;
}

export async function runStartupTasks(): Promise<void> {
  await waitForDatabase();
  await ensureDiarySchema();
  await ensureAIVideoTables();
  await ensureFoodSchema();
  await ensureFoodRatingsTable();
  await ensureDestinationCoverSchema();
  await ensureSystemSettingsTable();
  startAIVideoWorker();
}
