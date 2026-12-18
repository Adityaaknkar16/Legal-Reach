const normalizeOrigin = (value) => {
  const trimmed = String(value || '')
    .trim()
    .replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return /^localhost(?::|$)|^127\.0\.0\.1(?::|$)/i.test(trimmed)
    ? `http://${trimmed}`
    : `https://${trimmed}`;
};

export const getAllowedOrigins = () => {
  const rawSources = [
    process.env.CLIENT_URL,
    process.env.FRONTEND_URL,
    process.env.CORS_ORIGIN
  ]
    .filter(Boolean)
    .join(',');

  const configured = rawSources
    ? rawSources.split(',').map(normalizeOrigin).filter(Boolean)
    : ['http://localhost:5173', 'http://localhost:5174'];

  const extra = [
    process.env.RENDER_EXTERNAL_URL,
    process.env.BACKEND_URL
  ]
    .map(normalizeOrigin)
    .filter(Boolean);

  return Array.from(new Set([...configured, ...extra]));
};

export const isOriginAllowed = (origin) => {
  if (!origin) return true;
  return getAllowedOrigins().includes(normalizeOrigin(origin));
};

export const applyOriginCors = (req, res) => {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', normalizeOrigin(origin));
    res.setHeader('Vary', 'Origin');
  }
};

export const applyProxyFramePolicy = (req, res) => {
  applyOriginCors(req, res);
  res.removeHeader('X-Frame-Options');
  const allowedFrameAncestors = ["'self'", ...getAllowedOrigins()].join(' ');
  res.setHeader(
    'Content-Security-Policy',
    `default-src 'self' 'unsafe-inline' blob: data:; img-src * data: blob:; frame-ancestors ${allowedFrameAncestors}`
  );
};
