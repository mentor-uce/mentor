import { describe, expect, it } from 'vitest';
import { ServiceNotFoundError } from '@/ports';
import { ApiGatewayError } from '@/services/api';
import { queryClient, shouldRetryQuery } from './queryClient';
import { queryKeys } from './queryKeys';

describe('queryClient defaults & queryKeys factory (MEN-175)', () => {
  it('configures 60s staleTime and disables mutation retries by default', () => {
    const defaults = queryClient.getDefaultOptions();
    expect(defaults.queries?.staleTime).toBe(60_000);
    expect(defaults.queries?.refetchOnWindowFocus).toBe(false);
    expect(defaults.mutations?.retry).toBe(false);
  });

  it('never retries 4xx client errors, ServiceNotFoundError, or aborted requests', () => {
    for (const statusCode of [400, 401, 403, 404, 409, 422]) {
      const err = new ApiGatewayError({ statusCode, message: `HTTP ${statusCode}` });
      expect(shouldRetryQuery(0, err)).toBe(false);
    }

    expect(shouldRetryQuery(0, new ServiceNotFoundError('svc-1'))).toBe(false);
    expect(
      shouldRetryQuery(
        0,
        new ApiGatewayError({ statusCode: 0, message: 'Aborted', isAborted: true }),
      ),
    ).toBe(false);
  });

  it('retries transient 5xx and network errors once (failureCount < 1)', () => {
    const serverErr = new ApiGatewayError({ statusCode: 503, message: 'Unavailable' });
    const networkErr = new ApiGatewayError({
      statusCode: 0,
      message: 'Network error',
      isNetworkError: true,
    });

    expect(shouldRetryQuery(0, serverErr)).toBe(true);
    expect(shouldRetryQuery(1, serverErr)).toBe(false);
    expect(shouldRetryQuery(0, networkErr)).toBe(true);
    expect(shouldRetryQuery(1, networkErr)).toBe(false);
  });

  it('builds deterministic hierarchical query keys across all domains', () => {
    expect(queryKeys.services.list({ subject: 'Calc', page: 0, size: 20 })).toEqual([
      'services',
      'search',
      { subject: 'Calc', page: 0, size: 20 },
    ]);
    expect(queryKeys.services.detail('svc-1')).toEqual(['services', 'detail', 'svc-1']);
    expect(queryKeys.services.schedules('svc-1')).toEqual([
      'services',
      'detail',
      'svc-1',
      'schedules',
    ]);
    expect(queryKeys.bookings.mine()).toEqual(['bookings', 'mine']);
    expect(queryKeys.identity.me()).toEqual(['identity', 'me']);
  });
});