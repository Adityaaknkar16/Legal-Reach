const normalizeBaseUrl = (raw, fallback = '') => {
  const trimmed = String(raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return fallback;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return /^localhost(?::|$)|^127\.0\.0\.1(?::|$)/i.test(trimmed)
    ? `http://${trimmed}`
    : `https://${trimmed}`;
};

export const API_URL = normalizeBaseUrl(import.meta.env.VITE_API_URL, 'http://localhost:3000');
export const SOCKET_URL = normalizeBaseUrl(import.meta.env.VITE_SOCKET_URL, API_URL);

export const TURN_URL = (import.meta.env.VITE_TURN_URL || '').trim();
export const TURN_USERNAME = (import.meta.env.VITE_TURN_USERNAME || '').trim();
export const TURN_CREDENTIAL = (import.meta.env.VITE_TURN_CREDENTIAL || '').trim();
