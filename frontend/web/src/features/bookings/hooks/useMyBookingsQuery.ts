import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookingsApiAdapter } from '@/adapters';
import { serviceDetailKeys } from '@/features/catalog/hooks/useServiceDetailQuery';
import type {
  BookingResponse,
  BookingsPort,
  CancelBookingPayload,
  ListMyBookingsParams,
  Page,
} from '@/ports';
import { bookingKeys } from './useCreateBookingMutation';

export interface CancelBookingVariables {
  readonly bookingId: string;
  readonly serviceId: string;
  readonly reason?: string;
}

/**
 * Fetches paginated bookings for the signed-in student (`GET /api/v1/bookings/mine`).
 */
export function useMyBookingsQuery(
  params: ListMyBookingsParams = { role: 'STUDENT', page: 0, size: 10 },
  port: BookingsPort = bookingsApiAdapter,
) {
  const normalizedParams: ListMyBookingsParams = {
    role: params.role ?? 'STUDENT',
    ...(params.status ? { status: params.status } : {}),
    page: params.page ?? 0,
    size: params.size ?? 10,
  };

  return useQuery<Page<BookingResponse>, Error>({
    queryKey: [...bookingKeys.mine(), normalizedParams] as const,
    queryFn: ({ signal }) => port.listMine(normalizedParams, signal),
    placeholderData: keepPreviousData,
    retry: 1,
  });
}

/**
 * Cancels an existing booking (`POST /api/v1/bookings/{id}/cancel`) and invalidates
 * both `['bookings']` and the associated service schedules so the freed slot updates.
 */
export function useCancelBookingMutation(port: BookingsPort = bookingsApiAdapter) {
  const queryClient = useQueryClient();

  return useMutation<BookingResponse, Error, CancelBookingVariables>({
    mutationFn: ({ bookingId, reason }: CancelBookingVariables) => {
      const payload: CancelBookingPayload | undefined = reason?.trim()
        ? { reason: reason.trim() }
        : undefined;
      return port.cancelBooking(bookingId, payload);
    },
    onSuccess: async (_updated, { serviceId }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: bookingKeys.all }),
        queryClient.invalidateQueries({ queryKey: serviceDetailKeys.schedules(serviceId) }),
        queryClient.invalidateQueries({ queryKey: serviceDetailKeys.detail(serviceId) }),
      ]);
    },
  });
}