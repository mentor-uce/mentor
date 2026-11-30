import type {
  CatalogCategory,
  CatalogPort,
  CatalogSubject,
} from '@/ports';
import {
  buildApiRequestConfig,
  type CatalogCategoryDto,
  type CatalogCollectionDto,
  type CatalogSubjectDto,
  httpClient,
} from '@/services/api';

/**
 * Safely extracts an array from either a raw JSON array (`[]`) or a wrapped
 * collection object (`{ items }`, `{ content }`, `{ data }`).
 */
function unwrapCollection<T>(
  payload: CatalogCollectionDto<T> | null | undefined,
): readonly T[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if ('items' in payload && Array.isArray(payload.items)) return payload.items;
  if ('content' in payload && Array.isArray(payload.content)) return payload.content;
  if ('data' in payload && Array.isArray(payload.data)) return payload.data;
  return [];
}

function mapCategoryDto(dto: CatalogCategoryDto): CatalogCategory {
  return {
    id: dto.id,
    name: dto.name,
    slug: dto.slug,
    description: dto.description ?? undefined,
    active: dto.active ?? true,
  };
}

function mapSubjectDto(dto: CatalogSubjectDto): CatalogSubject {
  return {
    id: dto.id,
    name: dto.name,
    code: dto.code ?? undefined,
    categoryId: dto.categoryId ?? undefined,
    categoryName: dto.categoryName ?? undefined,
    description: dto.description ?? undefined,
    active: dto.active ?? true,
  };
}

/**
 * Infrastructure adapter implementing `CatalogPort` via the shared `httpClient`
 * targeting `/api/v1/catalog/subjects` and `/api/v1/catalog/categories`.
 */
export class CatalogApiAdapter implements CatalogPort {
  /**
   * Fetches all catalog subjects (`GET /api/v1/catalog/subjects`), cleanly
   * handling empty arrays (`[]`) and forwarding `AbortSignal` cancellation.
   */
  async listSubjects(signal?: AbortSignal): Promise<CatalogSubject[]> {
    const response = await httpClient.get<CatalogCollectionDto<CatalogSubjectDto>>(
      '/catalog/subjects',
      buildApiRequestConfig({ signal }),
    );
    return unwrapCollection(response.data).map(mapSubjectDto);
  }

  /**
   * Fetches all catalog categories (`GET /api/v1/catalog/categories`), cleanly
   * handling empty arrays (`[]`) and forwarding `AbortSignal` cancellation.
   */
  async listCategories(signal?: AbortSignal): Promise<CatalogCategory[]> {
    const response = await httpClient.get<CatalogCollectionDto<CatalogCategoryDto>>(
      '/catalog/categories',
      buildApiRequestConfig({ signal }),
    );
    return unwrapCollection(response.data).map(mapCategoryDto);
  }
}

/** Default singleton adapter instance for catalog queries. */
export const catalogApiAdapter: CatalogPort = new CatalogApiAdapter();
