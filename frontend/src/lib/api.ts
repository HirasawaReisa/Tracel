const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';
const API_ROOT = BASE_URL.replace(/\/api\/?$/, '');
const AUTH_STORAGE_KEY = 'tracel-auth';
const API_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT_MS ?? 15000);

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let userId = '';
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: { currentUser?: { id?: unknown } } };
      const candidate = parsed?.state?.currentUser?.id;
      if (typeof candidate === 'string') userId = candidate;
    }
  } catch {
    userId = '';
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(userId ? { 'x-user-id': userId } : {}),
        ...(init?.headers || {}),
      },
      ...init,
      signal: init?.signal ?? controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`请求超时（>${Math.floor(API_TIMEOUT_MS / 1000)}s）`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    let details: { error?: string } | null = null;
    try {
      const parsed: unknown = await res.json();
      if (parsed && typeof parsed === 'object' && 'error' in parsed) {
        const candidate = (parsed as { error?: unknown }).error;
        if (typeof candidate === 'string') {
          details = { error: candidate };
        }
      }
    } catch {
      details = null;
    }
    const msg = details?.error || `Request failed: ${res.status}`;
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export async function fetchAllPages<T>(path: string, limit = 100): Promise<T[]> {
  const first = await request<PaginatedResponse<T>>(`${path}${path.includes('?') ? '&' : '?'}page=1&limit=${limit}`);
  const all = [...first.data];
  for (let page = 2; page <= first.pagination.totalPages; page++) {
    const next = await request<PaginatedResponse<T>>(`${path}${path.includes('?') ? '&' : '?'}page=${page}&limit=${limit}`);
    all.push(...next.data);
  }

  // Defensive dedup for paginated endpoints with unstable ordering.
  const unique = new Map<string, T>();
  for (const item of all) {
    const maybeId = (item as { id?: unknown })?.id;
    if (typeof maybeId === 'string' && maybeId.length > 0) {
      unique.set(maybeId, item);
    } else {
      unique.set(`__idx_${unique.size}`, item);
    }
  }
  return Array.from(unique.values());
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) => request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

export function resolveAssetUrl(url: string | null | undefined): string {
  const raw = String(url ?? '').trim();
  if (!raw) return '';
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:') || raw.startsWith('blob:')) return raw;
  if (raw.startsWith('/')) return `${API_ROOT}${raw}`;
  return `${API_ROOT}/${raw}`;
}
