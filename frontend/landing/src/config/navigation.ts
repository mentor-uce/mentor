/**
 * Typed navigation helper for the Mentor Astro Landing Page (MEN-27 / MEN-28).
 * Standardizes external links toward the React Web SPA using `PUBLIC_APP_URL`
 * with a safe fallback to `http://localhost:5173`, and sanitizes optional
 * post-authentication `?redirect=` targets to prevent Open Redirect attacks.
 */

const DEFAULT_APP_URL = 'http://localhost:5173';
const AUTH_LOOP_PREFIXES = ['/login', '/register', '/verify-email'] as const;
const DUMMY_ORIGIN = 'https://mentor.internal';

/**
 * Resolves the normalized base URL of the React Web SPA without trailing slashes.
 */
export function getAppBaseUrl(): string {
  const configuredUrl = import.meta.env.PUBLIC_APP_URL || DEFAULT_APP_URL;
  return configuredUrl.replace(/\/+$/, '');
}

/**
 * Validates an optional internal redirect path for `?redirect=` query parameters.
 * Rejects absolute URLs, protocol-relative paths (`//`), backslashes, and auth loop routes.
 */
function sanitizeOptionalRedirect(rawRedirect?: string): string | null {
  if (!rawRedirect) return null;
  const trimmed = rawRedirect.trim();

  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    /[\u0000-\u001F\u007F]/.test(trimmed)
  ) {
    return null;
  }

  try {
    const parsed = new URL(trimmed, DUMMY_ORIGIN);
    if (parsed.origin !== DUMMY_ORIGIN) return null;

    const lowerPath = parsed.pathname.toLowerCase();
    const isAuthLoop = AUTH_LOOP_PREFIXES.some(
      (prefix) => lowerPath === prefix || lowerPath.startsWith(`${prefix}/`),
    );

    return isAuthLoop ? null : `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

/**
 * Returns the full URL to the React SPA institutional Login screen (`/login`),
 * optionally appending a sanitized `?redirect=` query parameter (e.g., `/dashboard`).
 */
export function getLoginUrl(redirectPath?: string): string {
  const base = `${getAppBaseUrl()}/login`;
  const safeRedirect = sanitizeOptionalRedirect(redirectPath);
  return safeRedirect ? `${base}?redirect=${encodeURIComponent(safeRedirect)}` : base;
}

/**
 * Returns the full URL to the React SPA Student Registration screen (`/register`),
 * optionally appending a sanitized `?redirect=` query parameter.
 */
export function getRegisterUrl(redirectPath?: string): string {
  const base = `${getAppBaseUrl()}/register`;
  const safeRedirect = sanitizeOptionalRedirect(redirectPath);
  return safeRedirect ? `${base}?redirect=${encodeURIComponent(safeRedirect)}` : base;
}

/**
 * Returns the full URL to the React SPA authenticated Dashboard (`/dashboard`).
 */
export function getAppDashboardUrl(): string {
  return `${getAppBaseUrl()}/dashboard`;
}
