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
 * OpenAPI v1 DTO representing an academic category (`GET /api/v1/catalog/categories`).
 */
export interface CatalogCategoryDto {
  readonly id: string;
  readonly name: string;
  readonly slug?: string;
  readonly description?: string | null;
  readonly active?: boolean;
}

/**
 * OpenAPI v1 DTO representing an academic subject (`GET /api/v1/catalog/subjects`).
 */
export interface CatalogSubjectDto {
  readonly id: string;
  readonly name: string;
  readonly code?: string | null;
  readonly categoryId?: string | null;
  readonly categoryName?: string | null;
  readonly description?: string | null;
  readonly active?: boolean;
}

/**
 * Supports either a direct JSON array or a wrapped `{ items / content / data }`
 * collection payload from API Gateway list endpoints.
 */
export type CatalogCollectionDto<T> =
  | readonly T[]
  | {
      readonly items?: readonly T[];
      readonly content?: readonly T[];
      readonly data?: readonly T[];
    };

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
 * OpenAPI v1 DTO representing the authenticated user's profile (`GET /api/v1/users/me`).
 * Supports both `emailVerified` and `isVerified` verification flags from backend DTOs.
 */
export interface UserProfileResponseDto {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly career?: string | null;
  readonly roles?: readonly string[];
  readonly activeRole?: string | null;
  readonly emailVerified?: boolean;
  readonly isVerified?: boolean;
  readonly createdAt?: string;
}

/**
 * Supported custom request headers permitted by backend CORS configuration
 * (`WebConfiguration.java`).
 */
export interface ApiRequestOptions {
  readonly signal?: AbortSignal;
  readonly idempotencyKey?: string;
}
