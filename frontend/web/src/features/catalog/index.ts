/**
 * Catalog bounded-context feature barrel file.
 */
export {
  catalogQueryKeys,
  mapCatalogErrorToFeedback,
  useCatalogCategoriesQuery,
  useCatalogSubjectsQuery,
} from './hooks/useCatalogQueries';
export type { CatalogErrorFeedback } from './hooks/useCatalogQueries';
