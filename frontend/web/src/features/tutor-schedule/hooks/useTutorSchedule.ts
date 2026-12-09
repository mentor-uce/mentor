import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { tutorScheduleMockAdapter } from '@/adapters';
import type { NewSlotValues, TutorSchedulePort, TutorSlot } from '@/ports';
import { addDays } from '../model/scheduleWeek';

export const tutorScheduleKeys = {
  all: ['tutor-schedule'] as const,
  week: (weekStart: Date) => [...tutorScheduleKeys.all, weekStart.toISOString()] as const,
};

/** Slots of the week starting at `weekStart` (Monday 00:00 local). */
export function useWeekSlotsQuery(
  weekStart: Date,
  port: TutorSchedulePort = tutorScheduleMockAdapter,
) {
  return useQuery<TutorSlot[], Error>({
    queryKey: tutorScheduleKeys.week(weekStart),
    queryFn: () => port.list(weekStart, addDays(weekStart, 7)),
    retry: 1,
  });
}

export function useAddSlotMutation(port: TutorSchedulePort = tutorScheduleMockAdapter) {
  const client = useQueryClient();
  return useMutation<TutorSlot, Error, NewSlotValues>({
    mutationFn: (values) => port.add(values),
    onSuccess: () => client.invalidateQueries({ queryKey: tutorScheduleKeys.all }),
  });
}

export function useRemoveSlotMutation(port: TutorSchedulePort = tutorScheduleMockAdapter) {
  const client = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (slotId) => port.remove(slotId),
    onSuccess: () => client.invalidateQueries({ queryKey: tutorScheduleKeys.all }),
  });
}
