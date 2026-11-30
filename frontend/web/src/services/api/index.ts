/**
 * Centralized API Gateway HTTP client, OpenAPI v1 contracts, in-memory auth
 * token registration, and normalized error utilities for the Mentor Web SPA.
 */
export {
  apiClient,
  buildApiRequestConfig,
  httpClient,
  setAuthTokenProvider,
} from './apiClient';
export type { AuthTokenProvider } from './apiClient';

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
} from './contracts';
