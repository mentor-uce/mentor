import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Tauri sets TAURI_DEV_HOST for mobile development on emulators or physical devices.
const tauriDevHost = process.env.TAURI_DEV_HOST;

/**
 * Vite configuration for Mentor Web SPA (`frontend/web`).
 * Configures clean path aliases (`@/*` for local source and `@design-system/*`
 * prepared for future monorepo shared design-system package consumption).
 */
export default defineConfig(({ mode }) => {
  const isQaOrDev =
    mode === 'qa' ||
    mode === 'development' ||
    process.env.VITE_ENABLE_SOURCEMAPS === 'true';

  return {
    clearScreen: false,
    build: {
      outDir: mode === 'desktop' || mode === 'android' ? `dist-${mode}` : 'dist',
      sourcemap: isQaOrDev,
    },
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@design-system': fileURLToPath(
          new URL('../../packages/design-system', import.meta.url),
        ),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
      ...(tauriDevHost
        ? {
            host: tauriDevHost,
            hmr: {
              protocol: 'ws',
              host: tauriDevHost,
              port: 5183,
            },
          }
        : {}),
    },
  };
});