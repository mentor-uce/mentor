import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bookingsApiAdapter } from '@/adapters';
import { serviceDetailKeys } from '@/features/catalog/hooks/useServiceDetailQuery';
import {
  InvalidBookingTransitionError,
  SlotTakenError,
} from '@/ports';
import type {
  BookingResponse,
  BookingsPort,
  RejectBookingPayload,
} from '@/ports';
import { bookingKeys } from './useCreateBookingMutation';

export interface ConfirmBookingVariables {
  readonly bookingId: string;
  readonly serviceId: string;
}

export interface RejectBookingVariables {
  readonly bookingId: string;
  readonly serviceId: string;
  readonly reason?: string;
}

function isConcurrencyConflict(error: unknown): boolean {
  return (
    error instanceof SlotTakenError ||
    error instanceof InvalidBookingTransitionError
  );
}

/**
 * Confirms a pending student booking request (`POST /api/v1/bookings/{id}/confirm`),
 * invalidating booking queries on success and refreshing on 409 conflicts.
 */
export function useConfirmBookingMutation(port: BookingsPort = bookingsApiAdapter) {
  const queryClient = useQueryClient();

  return useMutation<BookingResponse, Error, ConfirmBookingVariables>({
    mutationFn: ({ bookingId }: ConfirmBookingVariables) => port.confirmBooking(bookingId),
    onSuccess: async (_updated, { serviceId }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: bookingKeys.all }),
        queryClient.invalidateQueries({ queryKey: serviceDetailKeys.schedules(serviceId) }),
        queryClient.invalidateQueries({ queryKey: serviceDetailKeys.detail(serviceId) }),
      ]);
    },
    onError: async (error) => {
      if (isConcurrencyConflict(error)) {
        await queryClient.invalidateQueries({ queryKey: bookingKeys.all });
      }
    },
  });
}

/**
 * Rejects a pending student booking request (`POST /api/v1/bookings/{id}/reject`)
 * with an optional reason, invalidating booking queries on success and refreshing on 409 conflicts.
 */
export function useRejectBookingMutation(port: BookingsPort = bookingsApiAdapter) {
  const queryClient = useQueryClient();

  return useMutation<BookingResponse, Error, RejectBookingVariables>({
    mutationFn: ({ bookingId, reason }: RejectBookingVariables) => {
      const payload: RejectBookingPayload | undefined = reason?.trim()
        ? { reason: reason.trim() }
        : undefined;
      return port.rejectBooking(bookingId, payload);
    },
    onSuccess: async (_updated, { serviceId }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: bookingKeys.all }),
        queryClient.invalidateQueries({ queryKey: serviceDetailKeys.schedules(serviceId) }),
        queryClient.invalidateQueries({ queryKey: serviceDetailKeys.detail(serviceId) }),
      ]);
    },
    onError: async (error) => {
      if (isConcurrencyConflict(error)) {
        await queryClient.invalidateQueries({ queryKey: bookingKeys.all });
      }
    },
  });
}