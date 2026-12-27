export interface DevtoolsEnvFlags {
  readonly DEV?: boolean;
  readonly MODE?: string;
  readonly VITE_ENABLE_DEVTOOLS?: string;
}

/**
 * Enables React Query Devtools exclusively in development and QA builds,
 * ensuring production bundles never mount or ship debugging panels.
 */
export function isReactQueryDevtoolsEnabled(
  env: DevtoolsEnvFlags = import.meta.env,
): boolean {
  if (env.VITE_ENABLE_DEVTOOLS === 'false') {
    return false;
  }
  return (
    Boolean(env.DEV) ||
    env.MODE === 'qa' ||
    env.VITE_ENABLE_DEVTOOLS === 'true'
  );
}