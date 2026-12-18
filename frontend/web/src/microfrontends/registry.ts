import { runtimeConfig } from '@/config';

/** Supported remote microfrontend identifiers in the Mentor Web shell */
export type MicrofrontendId = 'mfe-tutoring' | 'mfe-admin';

export interface MicrofrontendRemoteConfig {
  /** Unique remote identifier */
  readonly id: MicrofrontendId;
  /** Human-readable module title shown in loading/fallback states */
  readonly displayName: string;
  /** Module Federation container scope name */
  readonly scope: string;
  /** Remote origin URL sourced from `runtimeConfig` */
  readonly remoteUrl: string;
  /** Exposed entry module path configured in Module Federation */
  readonly exposedModule: './TutoringApp' | './AdminApp';
  /** Expected remote entry manifest path */
  readonly entryFile: string;
}

/**
 * Singleton dependencies shared between the Web shell host and remote
 * microfrontends to prevent duplicate React/Router/Query/Store instances (MEN-27).
 */
export const SHARED_SINGLETON_DEPENDENCIES = Object.freeze([
  'react',
  'react-dom',
  'react-router-dom',
  '@tanstack/react-query',
  'zustand',
] as const);

/**
 * Typed registry of Module Federation remotes integrated by the Mentor Web shell.
 * Business logic for each remote lives outside the shell in its own application.
 */
export const MICROFRONTEND_REGISTRY: Readonly<
  Record<MicrofrontendId, MicrofrontendRemoteConfig>
> = Object.freeze({
  'mfe-tutoring': {
    id: 'mfe-tutoring',
    displayName: 'Módulo de Tutorías',
    scope: 'mfe_tutoring',
    remoteUrl: runtimeConfig.mfeTutoringUrl,
    exposedModule: './TutoringApp',
    entryFile: 'remoteEntry.js',
  },
  'mfe-admin': {
    id: 'mfe-admin',
    displayName: 'Panel Administrativo',
    scope: 'mfe_admin',
    remoteUrl: runtimeConfig.mfeAdminUrl,
    exposedModule: './AdminApp',
    entryFile: 'remoteEntry.js',
  },
});
