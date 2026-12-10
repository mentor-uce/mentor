/**
 * Application-level representation of a catalog category.
 */
export interface CatalogCategory {
  readonly id: string;
  readonly name: string;
  readonly slug?: string;
  readonly description?: string;
  readonly active: boolean;
}

/**
 * Application-level representation of a catalog subject.
 */
export interface CatalogSubject {
  readonly id: string;
  readonly name: string;
  readonly code?: string;
  readonly categoryId?: string;
  readonly categoryName?: string;
  readonly description?: string;
  readonly active: boolean;
}

/**
 * Outbound port for querying public academic catalog endpoints
 * (`GET /catalog/subjects`, `GET /catalog/categories`) without coupling
 * application features or UI components to HTTP/Axios internals.
 */
export interface CatalogPort {
  listSubjects(signal?: AbortSignal): Promise<CatalogSubject[]>;
  listCategories(signal?: AbortSignal): Promise<CatalogCategory[]>;
}
