import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { runtimeConfig } from '@/config';
import { normalizeApiError } from './apiError';

/**
 * Function returning the active in-memory OIDC access token (or null/undefined
 * when unauthenticated). Kept strictly in memory to prevent XSS token theft.
 */
export type AuthTokenProvider = () => string | null | undefined;

/**
 * Module-scoped in-memory token provider reference.
 * Never reads from `localStorage` or `sessionStorage`.
 */
let authTokenProvider: AuthTokenProvider | null = null;

/**
 * Registers the in-memory token provider used by `apiClient` request interceptors
 * to attach `Authorization: Bearer <token>` on authenticated API Gateway calls.
 */
export function setAuthTokenProvider(provider: AuthTokenProvider | null): void {
  authTokenProvider = provider;
}

/**
 * Configured Axios instance pointing to the centralized `runtimeConfig.apiBaseUrl`
 * with a 15-second timeout and JSON default headers (MEN-27 / MEN-29).
 */
export const apiClient: AxiosInstance = axios.create({
  baseURL: runtimeConfig.apiBaseUrl,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Request interceptor: reads the active access token from the in-memory provider
 * and injects `Authorization: Bearer <token>` when present.
 */
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = authTokenProvider?.();
    if (token && token.trim().length > 0) {
      config.headers.set('Authorization', `Bearer ${token}`);
    }
    return config;
  },
  (error) => Promise.reject(normalizeApiError(error)),
);

/**
 * Response interceptor: passes successful responses through and normalizes all
 * HTTP, timeout, or network failures into `ApiGatewayError` instances.
 */
apiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeApiError(error)),
);
