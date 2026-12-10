/**
 * Reusable React Router access-control guards for the Identity bounded context (MEN-28).
 * Frontend guards enhance navigation UX only and never replace backend authorization.
 */
export { RequireAuth } from './RequireAuth';
export type { RequireAuthProps } from './RequireAuth';

export { RequireVerified } from './RequireVerified';
export type { RequireVerifiedProps } from './RequireVerified';

export { RequireRole } from './RequireRole';
export type { RequireRoleProps } from './RequireRole';
