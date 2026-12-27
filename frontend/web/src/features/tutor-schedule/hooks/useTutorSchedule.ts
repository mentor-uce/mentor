import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { tutorScheduleApiAdapter } from '@/adapters';
import { queryKeys } from '@/app/queryKeys';
import type { NewSlotValues, TutorSchedulePort, TutorSlot } from '@/ports';
import { addDays } from '../model/scheduleWeek';
import { shouldRetryQuery } from '@/app/queryClient';

export const tutorScheduleKeys = queryKeys.tutorSchedule;

/** Slots of the week starting at `weekStart` (Monday 00:00 local). */
export function useWeekSlotsQuery(
  weekStart: Date,
  port: TutorSchedulePort = tutorScheduleApiAdapter,
) {
  return useQuery<TutorSlot[], Error>({
    queryKey: queryKeys.tutorSchedule.week(weekStart),
    queryFn: () => port.list(weekStart, addDays(weekStart, 7)),
    retry: shouldRetryQuery,
  });
}

export function useAddSlotMutation(port: TutorSchedulePort = tutorScheduleApiAdapter) {
  const client = useQueryClient();
  return useMutation<TutorSlot, Error, NewSlotValues>({
    mutationFn: (values) => port.add(values),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.tutorSchedule.all }),
  });
}

export function useRemoveSlotMutation(port: TutorSchedulePort = tutorScheduleApiAdapter) {
  const client = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (slotId) => port.remove(slotId),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.tutorSchedule.all }),
  });
}