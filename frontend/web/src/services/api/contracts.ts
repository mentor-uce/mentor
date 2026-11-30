/**
 * OpenAPI v1 contract definitions aligned with the Mentor backend controllers
 * and Springdoc OpenAPI specification (`/v3/api-docs`, `paths-to-match=/api/v1/**`).
 *
 * When `packages/contracts` is introduced in the monorepo, these types can be
 * re-exported directly from the generated package without changing callers.
 */

/**
 * Response DTO returned by `HelloController#hello()` (`GET /api/v1/hello`).
 */
export interface HelloResponseDto {
  readonly message: string;
}

/**
 * Normalized API error payload shape matching Spring / API Gateway error responses.
 */
export interface ApiErrorResponseDto {
  readonly message?: string;
  readonly detail?: string;
  readonly error?: string;
  readonly code?: string;
  readonly errors?: Record<string, string | string[]>;
  readonly fieldErrors?: Record<string, string | string[]>;
  readonly details?: Record<string, string | string[]>;
}

/**
 * Supported custom request headers permitted by backend CORS configuration
 * (`WebConfiguration.java`).
 */
export interface ApiRequestOptions {
  readonly signal?: AbortSignal;
  readonly idempotencyKey?: string;
}
