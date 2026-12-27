import { useCallback, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bookingsApiAdapter } from '@/adapters';
import { serviceDetailKeys } from '@/features/catalog/hooks/useServiceDetailQuery';
import { SlotTakenError } from '@/ports';
import type { BookingResponse, BookingsPort } from '@/ports';

export const bookingKeys = {
  all: ['bookings'] as const,
  mine: () => [...bookingKeys.all, 'mine'] as const,
};

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `booking-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export interface RequestBookingVariables {
  readonly serviceId: string;
  readonly slotId: string;
  readonly note?: string | null;
}

/**
 * TanStack Query mutation for `POST /api/v1/bookings` (MEN-192).
 *
 * Guarantees one `Idempotency-Key` UUID per booking attempt and reuses that exact
 * key across retries for the same `(serviceId, slotId)` attempt.
 * Invalidates service schedules, service detail, and `['bookings', 'mine']` on success.
 */
export function useCreateBookingMutation(port: BookingsPort = bookingsApiAdapter) {
  const queryClient = useQueryClient();
  const attemptRef = useRef<{ targetKey: string; idempotencyKey: string } | null>(null);

  const resetAttempt = useCallback(() => {
    attemptRef.current = null;
  }, []);

  const mutation = useMutation<BookingResponse, Error, RequestBookingVariables>({
    mutationFn: async ({ serviceId, slotId, note }) => {
      const targetKey = `${serviceId}:${slotId}`;
      if (!attemptRef.current || attemptRef.current.targetKey !== targetKey) {
        attemptRef.current = {
          targetKey,
          idempotencyKey: generateIdempotencyKey(),
        };
      }

      return port.createBooking(
        { serviceId, slotId, note },
        { idempotencyKey: attemptRef.current.idempotencyKey },
      );
    },
    onSuccess: async (_booking, { serviceId }) => {
      attemptRef.current = null;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: serviceDetailKeys.schedules(serviceId) }),
        queryClient.invalidateQueries({ queryKey: serviceDetailKeys.detail(serviceId) }),
        queryClient.invalidateQueries({ queryKey: bookingKeys.mine() }),
      ]);
    },
    onError: async (error, { serviceId }) => {
      if (error instanceof SlotTakenError) {
        attemptRef.current = null;
        await queryClient.invalidateQueries({ queryKey: serviceDetailKeys.schedules(serviceId) });
      }
    },
  });

  const resetBookingFeedback = useCallback(() => {
    attemptRef.current = null;
    mutation.reset();
  }, [mutation]);

  return {
    ...mutation,
    resetAttempt,
    resetBookingFeedback,
  };
}