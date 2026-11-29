import { create } from 'zustand';

/** Supported notification severity levels for the global toast stack */
export type NotificationType = 'info' | 'success' | 'warning' | 'error';

/** Active bounded-context role/area in the Mentor Web shell */
export type AppContext = 'public' | 'student' | 'tutor' | 'admin';

export interface AppNotification {
  /** Unique identifier generated when the notification is queued */
  id: string;
  /** Semantic severity level */
  type: NotificationType;
  /** Optional bold heading */
  title?: string;
  /** Main feedback message displayed in the toast */
  message: string;
}

export type NewAppNotification = Omit<AppNotification, 'id'>;

export interface AppState {
  /** Controls mobile/tablet drawer visibility in dashboard layouts */
  isMobileSidebarOpen: boolean;
  /** Active floating notifications rendered by AppProviders */
  notifications: AppNotification[];
  /** Active application context (`public`, `student`, `tutor`, `admin`) */
  activeContext: AppContext;

  /** Toggles mobile sidebar open/closed state */
  toggleSidebar: () => void;
  /** Explicitly closes the mobile sidebar */
  closeSidebar: () => void;
  /** Enqueues a new floating notification and returns its generated ID */
  addNotification: (notification: NewAppNotification) => string;
  /** Dismisses a notification by its unique ID */
  removeNotification: (id: string) => void;
  /** Updates the active application context */
  setActiveContext: (context: AppContext) => void;
}

/**
 * Generates a lightweight unique ID for transient UI notifications.
 */
function createNotificationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `notif-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * useAppStore
 *
 * Global Zustand store managing application-level UI state (MEN-27):
 * - Mobile sidebar visibility
 * - Transient toast notifications (`info`, `success`, `warning`, `error`)
 * - Active domain context (`public`, `student`, `tutor`, `admin`)
 */
export const useAppStore = create<AppState>((set) => ({
  isMobileSidebarOpen: false,
  notifications: [],
  activeContext: 'public',

  toggleSidebar: () =>
    set((state) => ({ isMobileSidebarOpen: !state.isMobileSidebarOpen })),

  closeSidebar: () => set({ isMobileSidebarOpen: false }),

  addNotification: (notification) => {
    const id = createNotificationId();
    set((state) => ({
      notifications: [...state.notifications, { ...notification, id }],
    }));
    return id;
  },

  removeNotification: (id) =>
    set((state) => ({
      notifications: state.notifications.filter((item) => item.id !== id),
    })),

  setActiveContext: (activeContext) => set({ activeContext }),
}));
