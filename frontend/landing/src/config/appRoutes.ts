import {
  getAppDashboardUrl,
  getLoginUrl,
  getRegisterUrl,
} from './navigation';

/**
 * Backward-compatible route map delegating to `src/config/navigation.ts`.
 */
export const APP_ROUTES = {
  login: getLoginUrl(),
  register: getRegisterUrl(),
  dashboard: getAppDashboardUrl(),
} as const;
