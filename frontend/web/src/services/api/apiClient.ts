import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';
import { runtimeConfig } from '@/config';
import { normalizeApiError } from './apiError';
import type { ApiRequestOptions } from './contracts';

/**
 * Function returning the active in-memory OIDC access token (or a Promise
 * resolving to it after automatic refresh). Kept strictly in memory to prevent XSS token theft.
 */
export type AuthTokenProvider = () =>
  | string
  | null
  | undefined
  | Promise<string | null | undefined>;

/**
 * Module-scoped in-memory token provider reference.
 * Never reads from `localStorage`, `sessionStorage`, or `document.cookie`.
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
 * Builds an Axios request configuration from `ApiRequestOptions`, forwarding
 * `AbortSignal` (`signal`) and optional `Idempotency-Key` headers.
 */
export function buildApiRequestConfig(
  options?: ApiRequestOptions,
): AxiosRequestConfig {
  const config: AxiosRequestConfig = {};

  if (options?.signal) {
    config.signal = options.signal;
  }

  if (options?.idempotencyKey?.trim()) {
    config.headers = {
      'Idempotency-Key': options.idempotencyKey.trim(),
    };
  }

  return config;
}

/**
 * Configured Axios instance pointing to `runtimeConfig.apiBaseUrl` (resolved from
 * `window.__MENTOR_CONFIG__` with fallback to `VITE_API_BASE_URL` or `/api/v1`).
 * Enforces consistent JSON serialization/deserialization and a 15s timeout.
 */
export const apiClient: AxiosInstance = axios.create({
  baseURL: runtimeConfig.apiBaseUrl,
  timeout: 15000,
  responseType: 'json',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

/** Semantic alias for the shared REST HTTP client. */
export const httpClient: AxiosInstance = apiClient;

/**
 * Request interceptor: invokes the in-memory token provider (supporting async
 * pre-request token refresh such as `keycloak.updateToken(30)`) and injects
 * `Authorization: Bearer <token>` when a valid token is available.
 */
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const token = await authTokenProvider?.();
    if (token && token.trim().length > 0) {
      config.headers.set('Authorization', `Bearer ${token.trim()}`);
    }
    return config;
  },
  (error) => Promise.reject(normalizeApiError(error)),
);

/**
 * Response interceptor: passes successful JSON responses through and normalizes
 * network, timeout, cancellation, and HTTP errors into `ApiGatewayError`.
 */
apiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeApiError(error)),
);
