/**
 * Centralized API Gateway HTTP client, OpenAPI v1 contracts, in-memory auth
 * token registration, and normalized error utilities for the Mentor Web SPA.
 */
export {
  apiClient,
  buildApiRequestConfig,
  httpClient,
  setAuthFailureHandler,
  setAuthTokenProvider,
} from './apiClient';
export type { AuthFailureHandler, AuthTokenProvider } from './apiClient';

export {
  ApiGatewayError,
  isRetryableGatewayError,
  normalizeApiError,
} from './apiError';
export type { ValidationDetails } from './apiError';

export type {
  ApiErrorResponseDto,
  ApiRequestOptions,
  CatalogCategoryDto,
  CatalogCollectionDto,
  CatalogSubjectDto,
  HelloResponseDto,
  UserProfileResponseDto,
} from './contracts';
