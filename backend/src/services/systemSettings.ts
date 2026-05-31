import { execute, query } from '../db';

const DASHSCOPE_API_KEY_SETTING = 'dashscope_api_key';

let cacheValue: string | null = null;
let cacheUpdatedAt = 0;
const CACHE_TTL_MS = 30_000;

export async function ensureSystemSettingsTable(): Promise<void> {
  await query(
    `CREATE TABLE IF NOT EXISTS system_settings (
      setting_key   VARCHAR(100) PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_by    VARCHAR(40) DEFAULT NULL,
      updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
  );
}

export async function getSystemSetting(key: string): Promise<{ value: string; updatedAt: string | null } | null> {
  const rows = await query<{ setting_value: string; updated_at: string }>(
    'SELECT setting_value, updated_at FROM system_settings WHERE setting_key = ? LIMIT 1',
    [key]
  );
  if (rows.length === 0) return null;
  return {
    value: rows[0].setting_value,
    updatedAt: rows[0].updated_at ?? null,
  };
}

export async function upsertSystemSetting(key: string, value: string, updatedBy: string | null): Promise<void> {
  await execute(
    `INSERT INTO system_settings (setting_key, setting_value, updated_by)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by), updated_at = NOW()`,
    [key, value, updatedBy]
  );
  if (key === DASHSCOPE_API_KEY_SETTING) {
    cacheValue = value;
    cacheUpdatedAt = Date.now();
  }
}

export async function getDashscopeApiKey(): Promise<{ apiKey: string; source: 'db' | 'env' | null; updatedAt: string | null }> {
  const now = Date.now();
  if (cacheValue !== null && now - cacheUpdatedAt < CACHE_TTL_MS) {
    return { apiKey: cacheValue, source: 'db', updatedAt: null };
  }

  const dbSetting = await getSystemSetting(DASHSCOPE_API_KEY_SETTING);
  if (dbSetting && dbSetting.value.trim()) {
    const value = dbSetting.value.trim();
    cacheValue = value;
    cacheUpdatedAt = now;
    return { apiKey: value, source: 'db', updatedAt: dbSetting.updatedAt };
  }

  const envValue = (process.env.DASHSCOPE_API_KEY || '').trim();
  if (envValue) {
    return { apiKey: envValue, source: 'env', updatedAt: null };
  }
  return { apiKey: '', source: null, updatedAt: null };
}

export async function setDashscopeApiKey(apiKey: string, updatedBy: string | null): Promise<void> {
  await upsertSystemSetting(DASHSCOPE_API_KEY_SETTING, apiKey.trim(), updatedBy);
}
