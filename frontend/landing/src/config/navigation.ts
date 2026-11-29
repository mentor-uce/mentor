/**
 * Typed navigation helper for the Mentor Astro Landing Page (MEN-27).
 * Standardizes external links toward the React Web SPA using `PUBLIC_APP_URL`
 * with a safe fallback to `http://localhost:5173` for local development.
 */

const DEFAULT_APP_URL = 'http://localhost:5173';

/**
 * Resolves the normalized base URL of the React Web SPA without trailing slashes.
 */
export function getAppBaseUrl(): string {
  const configuredUrl = import.meta.env.PUBLIC_APP_URL || DEFAULT_APP_URL;
  return configuredUrl.replace(/\/+$/, '');
}

/**
 * Returns the full URL to the React SPA institutional Login screen (`/login`).
 */
export function getLoginUrl(): string {
  return `${getAppBaseUrl()}/login`;
}

/**
 * Returns the full URL to the React SPA Student Registration screen (`/register`).
 */
export function getRegisterUrl(): string {
  return `${getAppBaseUrl()}/register`;
}

/**
 * Returns the full URL to the React SPA authenticated Dashboard (`/dashboard`).
 */
export function getAppDashboardUrl(): string {
  return `${getAppBaseUrl()}/dashboard`;
}
