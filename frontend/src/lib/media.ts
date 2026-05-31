const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';

function getApiOrigin(): string {
  try {
    return new URL(API_BASE_URL).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export function resolveMediaUrl(rawUrl: string | undefined | null): string {
  if (!rawUrl) return '';
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  if (/^data:/i.test(rawUrl)) return rawUrl;
  if (rawUrl.startsWith('/')) return `${getApiOrigin()}${rawUrl}`;
  return rawUrl;
}

