/**
 * Security sanitization helpers ensuring no OIDC tokens, JWTs, authorization
 * codes, credentials, or Authorization headers are ever exposed in UI error
 * banners, ErrorBoundaries, or console diagnostics (MEN-28 / MEN-30).
 */

const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;
const OIDC_QUERY_PARAM_PATTERN =
  /([?&](?:code|state|session_state|access_token|id_token|refresh_token)=)[^&\s#]+/gi;
const SECRET_KEY_VALUE_PATTERN =
  /(\b(?:authorization|client_secret|password|access_token|id_token|refresh_token)\b\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi;

const SENSITIVE_KEYS = new Set([
  'authorization',
  'accesstoken',
  'access_token',
  'idtoken',
  'id_token',
  'refreshtoken',
  'refresh_token',
  'password',
  'client_secret',
  'code',
  'session_state',
]);

/**
 * Redacts JWTs, Bearer tokens, OIDC callback query parameters, and credential
 * key/value pairs from a string before displaying or logging it.
 */
export function sanitizeSensitiveText(input: string): string {
  return input
    .replace(BEARER_PATTERN, 'Bearer [REDACTED]')
    .replace(JWT_PATTERN, '[REDACTED_JWT]')
    .replace(OIDC_QUERY_PARAM_PATTERN, '$1[REDACTED]')
    .replace(SECRET_KEY_VALUE_PATTERN, '$1[REDACTED]');
}

/**
 * Recursively clones and redacts sensitive fields from arbitrary log or error
 * metadata objects so tokens and credentials never reach diagnostic output.
 */
export function sanitizeLogPayload(value: unknown): unknown {
  if (typeof value === 'string') {
    return sanitizeSensitiveText(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLogPayload(item));
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: sanitizeSensitiveText(value.message),
    };
  }
  if (value !== null && typeof value === 'object') {
    const sanitized: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = sanitizeLogPayload(entry);
      }
    }
    return sanitized;
  }
  return value;
}
