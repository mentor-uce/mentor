import { describe, expect, it } from 'vitest';
import { isReactQueryDevtoolsEnabled } from './devtools';

describe('isReactQueryDevtoolsEnabled', () => {
  it('enables devtools in development mode', () => {
    expect(isReactQueryDevtoolsEnabled({ DEV: true, MODE: 'development' })).toBe(true);
  });

  it('enables devtools in QA mode builds', () => {
    expect(isReactQueryDevtoolsEnabled({ DEV: false, MODE: 'qa' })).toBe(true);
  });

  it('enables devtools when VITE_ENABLE_DEVTOOLS is explicitly true', () => {
    expect(
      isReactQueryDevtoolsEnabled({ DEV: false, MODE: 'production', VITE_ENABLE_DEVTOOLS: 'true' }),
    ).toBe(true);
  });

  it('disables devtools in production builds by default', () => {
    expect(isReactQueryDevtoolsEnabled({ DEV: false, MODE: 'production' })).toBe(false);
  });
});