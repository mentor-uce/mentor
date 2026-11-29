/**
 * Centralized API Gateway HTTP client, in-memory auth token registration,
 * and normalized error utilities for the Mentor Web SPA (MEN-27).
 */
export { apiClient, setAuthTokenProvider } from './apiClient';
export type { AuthTokenProvider } from './apiClient';

export { ApiGatewayError, normalizeApiError } from './apiError';
export type { ValidationDetails } from './apiError';
