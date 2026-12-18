import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';
import { runtimeConfig } from '@/config';
import { ApiGatewayError, normalizeApiError } from './apiError';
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
 * Callback invoked when the API Gateway rejects a request with `401` (expired or
 * invalid token) or `403` (insufficient role/permissions).
 */
export type AuthFailureHandler = (
  statusCode: 401 | 403,
  error: ApiGatewayError,
) => void;

/**
 * Business rejections that arrive as `403` but are not authorization failures: the
 * session stays valid and the calling screen explains what to do (e.g. verify the email).
 */
const NON_AUTH_FAILURE_CODES = { ACCOUNT_NOT_VERIFIED: 'ACCOUNT_NOT_VERIFIED' } as const;

let authFailureHandler: AuthFailureHandler | null = null;

/**
 * Registers a centralized handler for `401` and `403` API Gateway responses.
 */
export function setAuthFailureHandler(handler: AuthFailureHandler | null): void {
  authFailureHandler = handler;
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
 * Invokes `authFailureHandler` on `401` and `403` responses for centralized session control,
 * except for the `ACCOUNT_NOT_VERIFIED` business rejection, which the screen handles itself.
 */
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const normalized = normalizeApiError(error);
    const isBusinessRejection = normalized.code === NON_AUTH_FAILURE_CODES.ACCOUNT_NOT_VERIFIED;
    if (!isBusinessRejection && (normalized.statusCode === 401 || normalized.statusCode === 403)) {
      authFailureHandler?.(normalized.statusCode, normalized);
    }
    return Promise.reject(normalized);
  },
);
