import { create } from 'zustand';
import {
  AuthenticatedUser,
  AuthSessionStatus,
  UserRole,
} from '../types/auth.types';

export interface AuthState {
  /** Currently authenticated user profile kept strictly in memory */
  user: AuthenticatedUser | null;
  /** Active authorization roles for the authenticated user */
  roles: UserRole[];
  /** Current Keycloak OIDC session lifecycle status */
  status: AuthSessionStatus;
  /** Human-readable authentication error message (never contains raw tokens) */
  errorMessage: string | null;
  /** Indicates the previous authenticated session expired and requires re-login */
  sessionExpired: boolean;
  /** True from the moment the user asks to sign out until the browser leaves for Keycloak */
  isLoggingOut: boolean;
  /** Message shown when the Keycloak sign-out could not be completed (user may retry) */
  logoutErrorMessage: string | null;

  /** Marks the sign-out as in progress; guards block new logins and redirects meanwhile */
  beginLogout: () => void;
  /** Records a failed sign-out, keeping the session so the user can retry */
  failLogout: (message: string) => void;
  /** Stores authenticated user and roles in memory and marks session authenticated */
  setSession: (user: AuthenticatedUser) => void;
  /** Clears in-memory user identity and transitions status to unauthenticated */
  clearSession: () => void;
  /** Clears in-memory user identity and flags the session as expired */
  markSessionExpired: () => void;
  /** Updates the session lifecycle status */
  setStatus: (status: AuthSessionStatus) => void;
  /** Records an authentication failure state and error message */
  setError: (message: string) => void;
  /** Partially updates the in-memory user profile fields */
  updateUser: (partial: Partial<AuthenticatedUser>) => void;
  /** Switches the active UI role if the user holds that role */
  setActiveRole: (role: UserRole) => void;
  /** Checks whether the current user holds the given role */
  hasRole: (role: UserRole) => boolean;
}

/**
 * useAuthStore
 *
 * Strictly in-memory Zustand store holding authenticated user identity,
 * roles, session status, and authentication error state (MEN-28).
 * Never persisted to `localStorage`, `sessionStorage`, or cookies.
 */
export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  roles: [],
  status: 'initializing',
  errorMessage: null,
  sessionExpired: false,
  isLoggingOut: false,
  logoutErrorMessage: null,

  beginLogout: () => set({ isLoggingOut: true, logoutErrorMessage: null }),

  failLogout: (message) => set({ isLoggingOut: false, logoutErrorMessage: message }),

  setSession: (user) =>
    set({
      user,
      roles: user.roles,
      status: 'authenticated',
      errorMessage: null,
      sessionExpired: false,
    }),

  clearSession: () =>
    set({
      user: null,
      roles: [],
      status: 'unauthenticated',
      errorMessage: null,
      sessionExpired: false,
    }),

  markSessionExpired: () =>
    set({
      user: null,
      roles: [],
      status: 'unauthenticated',
      errorMessage: null,
      sessionExpired: true,
    }),

  setStatus: (status) => set({ status }),

  setError: (message) =>
    set({
      user: null,
      roles: [],
      status: 'error',
      errorMessage: message,
    }),

  updateUser: (partial) =>
    set((state) => {
      if (!state.user) return state;
      const updatedUser: AuthenticatedUser = { ...state.user, ...partial };
      return {
        user: updatedUser,
        roles: updatedUser.roles,
      };
    }),

  setActiveRole: (role) =>
    set((state) => {
      if (!state.user || !state.roles.includes(role)) return state;
      return {
        user: { ...state.user, activeRole: role },
      };
    }),

  hasRole: (role) => get().roles.includes(role),
}));
