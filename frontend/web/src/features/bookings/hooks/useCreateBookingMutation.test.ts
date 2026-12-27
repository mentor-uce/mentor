// @vitest-environment jsdom
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { serviceDetailKeys } from '@/features/catalog/hooks/useServiceDetailQuery';
import { DuplicateBookingError, SlotTakenError } from '@/ports';
import type { BookingResponse, BookingsPort } from '@/ports';
import { bookingKeys, useCreateBookingMutation } from './useCreateBookingMutation';

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: queryClient }, children);
  };
}

function makePort(createBooking: BookingsPort['createBooking']): BookingsPort {
  return {
    createBooking,
    listMine: vi.fn(),
    cancelBooking: vi.fn(),
    confirmBooking: vi.fn(),
    rejectBooking: vi.fn(),
  };
}

const mockPendingBooking: BookingResponse = {
  id: 'booking-1',
  serviceId: 'service-1',
  slotId: 'slot-1',
  studentKeycloakId: 'student-kc-1',
  tutorKeycloakId: 'tutor-kc-1',
  startsAt: '2026-12-14T16:00:00Z',
  endsAt: '2026-12-14T17:00:00Z',
  note: null,
  agreedPriceCents: 0,
  paymentRequired: false,
  status: 'PENDING',
  allowedActions: ['CANCEL'],
  createdAt: '2026-12-13T10:00:00Z',
};

describe('useCreateBookingMutation', () => {
  it('sends slotId with Idempotency-Key, returns PENDING booking, and invalidates schedules and my bookings', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    const port = makePort(vi.fn().mockResolvedValue(mockPendingBooking));

    const { result } = renderHook(() => useCreateBookingMutation(port), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ serviceId: 'service-1', slotId: 'slot-1' });
    });

    expect(port.createBooking).toHaveBeenCalledTimes(1);
    const [payload, options] = vi.mocked(port.createBooking).mock.calls[0];
    expect(payload).toEqual({ serviceId: 'service-1', slotId: 'slot-1', note: undefined });
    expect(options.idempotencyKey).toMatch(/^[0-9a-f-]{10,}$/i);
    await waitFor(() => expect(result.current.data?.status).toBe('PENDING'));

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: serviceDetailKeys.schedules('service-1'),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: serviceDetailKeys.detail('service-1'),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: bookingKeys.mine(),
    });
  });

  it('reuses the exact same Idempotency-Key when retrying a failed attempt for the same slot', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    const port = makePort(
      vi
        .fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce(mockPendingBooking),
    );

    const { result } = renderHook(() => useCreateBookingMutation(port), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ serviceId: 'service-1', slotId: 'slot-1' }),
      ).rejects.toThrow('Network error');
    });

    await act(async () => {
      await result.current.mutateAsync({ serviceId: 'service-1', slotId: 'slot-1' });
    });

    expect(port.createBooking).toHaveBeenCalledTimes(2);
    const firstKey = vi.mocked(port.createBooking).mock.calls[0][1].idempotencyKey;
    const secondKey = vi.mocked(port.createBooking).mock.calls[1][1].idempotencyKey;
    expect(secondKey).toBe(firstKey);
  });

  it('generates a fresh Idempotency-Key when switching to a different slot', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    const port = makePort(
      vi
        .fn()
        .mockRejectedValueOnce(new DuplicateBookingError())
        .mockResolvedValueOnce({ ...mockPendingBooking, slotId: 'slot-2' }),
    );

    const { result } = renderHook(() => useCreateBookingMutation(port), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ serviceId: 'service-1', slotId: 'slot-1' }),
      ).rejects.toBeInstanceOf(DuplicateBookingError);
    });

    await act(async () => {
      await result.current.mutateAsync({ serviceId: 'service-1', slotId: 'slot-2' });
    });

    const slot1Key = vi.mocked(port.createBooking).mock.calls[0][1].idempotencyKey;
    const slot2Key = vi.mocked(port.createBooking).mock.calls[1][1].idempotencyKey;
    expect(slot2Key).not.toBe(slot1Key);
  });

  it('invalidates service schedules when 409 SLOT_TAKEN is returned', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    const port = makePort(vi.fn().mockRejectedValue(new SlotTakenError()));

    const { result } = renderHook(() => useCreateBookingMutation(port), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ serviceId: 'service-1', slotId: 'slot-1' }),
      ).rejects.toBeInstanceOf(SlotTakenError);
    });

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: serviceDetailKeys.schedules('service-1'),
    });
  });
});