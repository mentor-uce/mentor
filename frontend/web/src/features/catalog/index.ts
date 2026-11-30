/**
 * Catalog bounded-context feature barrel file.
 */
export { GatewayCatalogStatusPanel } from './components/GatewayCatalogStatusPanel';
export {
  catalogQueryKeys,
  mapCatalogErrorToFeedback,
  useCatalogCategoriesQuery,
  useCatalogSubjectsQuery,
} from './hooks/useCatalogQueries';
export type { CatalogErrorFeedback } from './hooks/useCatalogQueries';
