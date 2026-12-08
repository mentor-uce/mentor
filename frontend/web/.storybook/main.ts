import type { StorybookConfig } from '@storybook/react-vite';

/**
 * Storybook configuration for Mentor Web SPA (MEN-129).
 *
 * The React + Vite framework reuses `vite.config.ts`, so the `@/*` and
 * `@design-system/*` aliases and the PostCSS/Tailwind pipeline apply to
 * stories exactly as they do to the app.
 */
const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  core: {
    disableTelemetry: true,
  },
};

export default config;
