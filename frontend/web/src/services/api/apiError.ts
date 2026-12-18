import axios from 'axios';
import { sanitizeSensitiveText } from '@/features/identity/utils/logSanitizer';
import type { ApiErrorResponseDto } from './contracts';

/**
 * Structured validation errors mapped by field name returned by the API Gateway.
 */
export type ValidationDetails = Record<string, string | string[]>;

/**
 * ApiGatewayError
 *
 * Normalized HTTP error class thrown by the Axios interceptors (MEN-27 / MEN-29).
 * Standardizes HTTP status codes, network/timeout/cancellation flags, and
 * field-level validation details across REST `/api/v1` endpoints.
 */
export class ApiGatewayError extends Error {
  public readonly statusCode: number;
  public readonly code?: string;
  public readonly validationDetails?: ValidationDetails;
  public readonly isNetworkError: boolean;
  public readonly isTimeout: boolean;
  public readonly isAborted: boolean;

  constructor(params: {
    statusCode: number;
    message: string;
    code?: string;
    validationDetails?: ValidationDetails;
    isNetworkError?: boolean;
    isTimeout?: boolean;
    isAborted?: boolean;
  }) {
    super(sanitizeSensitiveText(params.message));
    this.name = 'ApiGatewayError';
    this.statusCode = params.statusCode;
    this.code = params.code;
    this.validationDetails = params.validationDetails;
    this.isNetworkError = Boolean(params.isNetworkError);
    this.isTimeout = Boolean(params.isTimeout);
    this.isAborted = Boolean(params.isAborted);

    Object.setPrototypeOf(this, ApiGatewayError.prototype);
  }
}

/**
 * Maps common HTTP status codes (`400`, `401`, `403`, `404`, `409`, `422`, `429`,
 * `500`, `503`) to clear fallback messages when the backend omits `message`/`detail`.
 */
function getDefaultMessageForStatus(statusCode: number): string {
  switch (statusCode) {
    case 400:
      return 'Invalid request data. Please review the submitted fields.';
    case 401:
      return 'Your institutional session has expired or is invalid.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested resource was not found.';
    case 409:
      return 'A conflict occurred with the current state of the resource.';
    case 422:
      return 'Validation failed for the submitted data.';
    case 429:
      return 'Too many requests. Please wait a moment and try again.';
    case 500:
      return 'An internal server error occurred. Please try again later.';
    case 503:
      return 'The API Gateway or an upstream service is temporarily unavailable. Please try again shortly.';
    default:
      return statusCode >= 500
        ? 'An internal server error occurred. Please try again later.'
        : 'An unexpected API error occurred.';
  }
}

/**
 * Normalizes any thrown Axios, AbortSignal, or unknown error into an `ApiGatewayError`.
 */
export function normalizeApiError(error: unknown): ApiGatewayError {
  if (error instanceof ApiGatewayError) {
    return error;
  }

  if (
    axios.isCancel(error) ||
    (error instanceof DOMException && error.name === 'AbortError')
  ) {
    return new ApiGatewayError({
      statusCode: 0,
      code: 'ERR_CANCELED',
      message: 'The request was cancelled.',
      isNetworkError: false,
      isTimeout: false,
      isAborted: true,
    });
  }

  if (axios.isAxiosError<ApiErrorResponseDto>(error)) {
    if (error.code === 'ERR_CANCELED') {
      return new ApiGatewayError({
        statusCode: 0,
        code: 'ERR_CANCELED',
        message: 'The request was cancelled.',
        isNetworkError: false,
        isTimeout: false,
        isAborted: true,
      });
    }

    const statusCode = error.response?.status ?? 0;
    const payload = error.response?.data;
    const isNetworkError = !error.response;
    const isTimeout =
      error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';

    const validationDetails =
      payload?.errors ?? payload?.fieldErrors ?? payload?.details;

    const message =
      payload?.message ||
      payload?.detail ||
      payload?.error ||
      (isNetworkError
        ? isTimeout
          ? 'The request timed out while connecting to the API Gateway.'
          : 'Unable to reach the API Gateway. Check your network connection.'
        : getDefaultMessageForStatus(statusCode));

    return new ApiGatewayError({
      statusCode,
      message,
      code: payload?.code ?? error.code,
      validationDetails,
      isNetworkError,
      isTimeout,
      isAborted: false,
    });
  }

  if (error instanceof Error) {
    return new ApiGatewayError({
      statusCode: 0,
      message: error.message,
      isNetworkError: false,
      isTimeout: false,
      isAborted: false,
    });
  }

  return new ApiGatewayError({
    statusCode: 0,
    message: 'An unknown error occurred.',
    isNetworkError: false,
    isTimeout: false,
    isAborted: false,
  });
}

/**
 * Determines whether a failed query should be retried by TanStack Query.
 * Client errors (`400`, `401`, `403`, `404`, `422`) and aborted requests are
 * never retried; transient `503` / network failures allow a single retry.
 */
export function isRetryableGatewayError(
  failureCount: number,
  error: unknown,
): boolean {
  if (failureCount >= 1) return false;
  const normalized = normalizeApiError(error);
  if (normalized.isAborted) return false;
  if (normalized.statusCode === 503 || normalized.isNetworkError) return true;
  return normalized.statusCode >= 500;
}
