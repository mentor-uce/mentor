/**
 * Global client state management using Zustand stores (session UI state, active
 * context, and floating notifications) for the Mentor Web SPA (MEN-27).
 */
export { useAppStore } from './useAppStore';
export type {
  AppContext,
  AppNotification,
  AppState,
  NewAppNotification,
  NotificationType,
} from './useAppStore';
