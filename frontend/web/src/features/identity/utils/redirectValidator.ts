/**
 * Post-authentication redirect validation utilities for MEN-28.
 * Prevents Open Redirect vulnerabilities and infinite authentication loops
 * by strictly enforcing internal relative SPA paths.
 */

const DEFAULT_POST_LOGIN_PATH = '/dashboard';
const AUTH_LOOP_PATH_PREFIXES = ['/login', '/register', '/verify-email'] as const;
const DUMMY_ORIGIN = 'https://mentor.internal';

/**
 * Validates and sanitizes a raw redirect target path.
 *
 * Security rules enforced:
 * 1. Must be a non-empty string starting with a single `/`.
 * 2. Rejects protocol-relative URLs (`//`), backslashes (`\`), absolute schemes
 *    (`http://`, `https://`, `javascript:`, `data:`), and control characters.
 * 3. Parses against a dummy internal origin to verify `url.origin` never changes.
 * 4. Blocks authentication routes (`/login`, `/register`, `/verify-email`) to
 *    prevent post-login redirect loops.
 */
export function sanitizeRedirectPath(
  rawRedirect?: string | null,
  fallback: string = DEFAULT_POST_LOGIN_PATH,
): string {
  if (!rawRedirect) {
    return fallback;
  }

  const trimmed = rawRedirect.trim();

  // Reject empty strings, non-slash prefixes, protocol-relative URLs, and backslashes
  if (
    trimmed.length === 0 ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\')
  ) {
    return fallback;
  }

  // Reject ASCII control characters (e.g., newlines, tabs, null bytes)
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, DUMMY_ORIGIN);

    // Ensure resolution stayed strictly within the internal SPA origin
    if (parsed.origin !== DUMMY_ORIGIN) {
      return fallback;
    }

    const normalizedPath = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    const lowerPathname = parsed.pathname.toLowerCase();

    // Prevent redirect loops back into public authentication or verification routes
    const isAuthLoopPath = AUTH_LOOP_PATH_PREFIXES.some(
      (prefix) => lowerPathname === prefix || lowerPathname.startsWith(`${prefix}/`),
    );

    if (isAuthLoopPath) {
      return fallback;
    }

    return normalizedPath;
  } catch {
    return fallback;
  }
}

/**
 * Builds an internal `/login` URL carrying a sanitized `redirect` query parameter
 * and optional `reason` (e.g. `session_expired`) so unauthenticated users can
 * safely return to their intended SPA destination.
 */
export function buildLoginRedirectUrl(
  targetPath?: string,
  reason?: string,
): string {
  const safeTarget = sanitizeRedirectPath(targetPath, DEFAULT_POST_LOGIN_PATH);
  const params = new URLSearchParams();
  if (reason) {
    params.set('reason', reason);
  }
  params.set('redirect', safeTarget);
  return `/login?${params.toString()}`;
}
