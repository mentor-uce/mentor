import axios from 'axios';

/**
 * Structured validation errors mapped by field name returned by the API Gateway.
 */
export type ValidationDetails = Record<string, string | string[]>;

interface BackendErrorPayload {
  message?: string;
  detail?: string;
  error?: string;
  code?: string;
  errors?: ValidationDetails;
  fieldErrors?: ValidationDetails;
  details?: ValidationDetails;
}

/**
 * ApiGatewayError
 *
 * Normalized HTTP error class thrown by the Axios response interceptor (MEN-27).
 * Standardizes status codes, human-readable messages, and field-level validation
 * details across REST `/api/v1` endpoints so UI layers never inspect raw Axios errors.
 */
export class ApiGatewayError extends Error {
  public readonly statusCode: number;
  public readonly code?: string;
  public readonly validationDetails?: ValidationDetails;
  public readonly isNetworkError: boolean;

  constructor(params: {
    statusCode: number;
    message: string;
    code?: string;
    validationDetails?: ValidationDetails;
    isNetworkError?: boolean;
  }) {
    super(params.message);
    this.name = 'ApiGatewayError';
    this.statusCode = params.statusCode;
    this.code = params.code;
    this.validationDetails = params.validationDetails;
    this.isNetworkError = Boolean(params.isNetworkError);

    Object.setPrototypeOf(this, ApiGatewayError.prototype);
  }
}

/**
 * Maps common HTTP status codes to clear fallback messages when the backend
 * does not return an explicit `message` or `detail` field.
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
    default:
      return statusCode >= 500
        ? 'An internal server error occurred. Please try again later.'
        : 'An unexpected API error occurred.';
  }
}

/**
 * Normalizes any thrown Axios or unknown error into an `ApiGatewayError` instance.
 */
export function normalizeApiError(error: unknown): ApiGatewayError {
  if (error instanceof ApiGatewayError) {
    return error;
  }

  if (axios.isAxiosError<BackendErrorPayload>(error)) {
    const statusCode = error.response?.status ?? 0;
    const payload = error.response?.data;
    const isNetworkError = !error.response;

    const validationDetails =
      payload?.errors ?? payload?.fieldErrors ?? payload?.details;

    const message =
      payload?.message ||
      payload?.detail ||
      payload?.error ||
      (isNetworkError
        ? error.code === 'ECONNABORTED'
          ? 'The request timed out while connecting to the API Gateway.'
          : 'Unable to reach the API Gateway. Check your network connection.'
        : getDefaultMessageForStatus(statusCode));

    return new ApiGatewayError({
      statusCode,
      message,
      code: payload?.code ?? error.code,
      validationDetails,
      isNetworkError,
    });
  }

  if (error instanceof Error) {
    return new ApiGatewayError({
      statusCode: 0,
      message: error.message,
      isNetworkError: false,
    });
  }

  return new ApiGatewayError({
    statusCode: 0,
    message: 'An unknown error occurred.',
    isNetworkError: false,
  });
}
