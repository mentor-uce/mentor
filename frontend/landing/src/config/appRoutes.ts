/**
 * Centralized external SPA URL resolution for the Mentor Astro Landing Page.
 * Uses `PUBLIC_APP_URL` from the environment, defaulting to `http://localhost:5173`
 * for local development with the React + Vite application.
 */
const rawAppUrl = import.meta.env.PUBLIC_APP_URL || 'http://localhost:5173';
const normalizedAppUrl = rawAppUrl.replace(/\/+$/, '');

export const APP_ROUTES = {
  login: `${normalizedAppUrl}/login`,
  register: `${normalizedAppUrl}/register`,
} as const;
