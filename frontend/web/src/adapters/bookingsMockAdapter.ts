import {
  DuplicateBookingError,
  InvalidBookingTransitionError,
  SlotTakenError,
} from '@/ports';
import type {
  BookingResponse,
  BookingsPort,
  CancelBookingPayload,
  CreateBookingOptions,
  CreateBookingPayload,
  ListMyBookingsParams,
  Page,
  RejectBookingPayload,
} from '@/ports';

export const INITIAL_MOCK_BOOKINGS: BookingResponse[] = [
  {
    id: 'booking-101',
    serviceId: 'svc-1',
    slotId: 'slot-101',
    studentKeycloakId: 'student-kc-1',
    tutorKeycloakId: 'tutor-kc-1',
    studentName: 'Mateo Villacís',
    tutorName: 'Sarith Mijal',
    serviceTitle: 'Física II · Mecánica',
    subject: 'Física',
    startsAt: '2026-12-16T15:00:00Z',
    endsAt: '2026-12-16T16:00:00Z',
    note: 'Repaso para examen parcial',
    agreedPriceCents: 0,
    paymentRequired: false,
    status: 'PENDING',
    allowedActions: ['CANCEL'],
    createdAt: '2026-12-13T10:00:00Z',
  },
  {
    id: 'booking-102',
    serviceId: 'svc-2',
    slotId: 'slot-102',
    studentKeycloakId: 'student-kc-1',
    tutorKeycloakId: 'tutor-kc-2',
    studentName: 'Valeria Paredes',
    tutorName: 'Carlos Mendoza',
    serviceTitle: 'Cálculo I · Derivadas',
    subject: 'Matemática',
    startsAt: '2026-12-17T18:00:00Z',
    endsAt: '2026-12-17T19:00:00Z',
    note: null,
    agreedPriceCents: 0,
    paymentRequired: false,
    status: 'CONFIRMED',
    allowedActions: ['CANCEL'],
    createdAt: '2026-12-12T14:30:00Z',
  },
  {
    id: 'booking-103',
    serviceId: 'svc-3',
    slotId: 'slot-103',
    studentKeycloakId: 'student-kc-1',
    tutorKeycloakId: 'tutor-kc-3',
    studentName: 'Sebastián Ortiz',
    tutorName: 'Ana Morales',
    serviceTitle: 'Álgebra lineal',
    subject: 'Matemática',
    startsAt: '2026-12-11T14:00:00Z',
    endsAt: '2026-12-11T15:00:00Z',
    note: null,
    agreedPriceCents: 0,
    paymentRequired: false,
    status: 'REJECTED',
    allowedActions: [],
    reasonCode: 'TUTOR_UNAVAILABLE',
    createdAt: '2026-12-10T09:00:00Z',
  },
  {
    id: 'booking-104',
    serviceId: 'svc-4',
    slotId: 'slot-104',
    studentKeycloakId: 'student-kc-1',
    tutorKeycloakId: 'tutor-kc-4',
    studentName: 'Camila Zambrano',
    tutorName: 'Diego Paredes',
    serviceTitle: 'Programación · Python',
    subject: 'Programación',
    startsAt: '2026-12-10T16:00:00Z',
    endsAt: '2026-12-10T17:00:00Z',
    note: null,
    agreedPriceCents: 0,
    paymentRequired: false,
    status: 'CANCELLED',
    allowedActions: [],
    reasonCode: 'STUDENT_CANCELLED',
    cancellationActor: 'STUDENT',
    createdAt: '2026-12-09T11:00:00Z',
  },
];

export const INITIAL_MOCK_TUTOR_BOOKINGS: BookingResponse[] = [
  {
    id: 'tutor-booking-201',
    serviceId: 'svc-1',
    slotId: 'slot-201',
    studentKeycloakId: 'student-kc-201',
    tutorKeycloakId: 'tutor-kc-1',
    studentName: 'Mateo Villacís',
    tutorName: 'Kevin Tenorio',
    serviceTitle: 'Programación Web · React & TypeScript',
    subject: 'Ingeniería de Software',
    startsAt: '2026-12-16T15:00:00Z',
    endsAt: '2026-12-16T16:00:00Z',
    note: 'Necesito ayuda con hooks personalizados y manejo de estado.',
    agreedPriceCents: 0,
    paymentRequired: false,
    status: 'PENDING',
    allowedActions: ['CONFIRM', 'REJECT'],
    createdAt: '2026-12-14T09:15:00Z',
  },
  {
    id: 'tutor-booking-202',
    serviceId: 'svc-1',
    slotId: 'slot-202',
    studentKeycloakId: 'student-kc-202',
    tutorKeycloakId: 'tutor-kc-1',
    studentName: 'Valeria Paredes',
    tutorName: 'Kevin Tenorio',
    serviceTitle: 'Programación Web · React & TypeScript',
    subject: 'Ingeniería de Software',
    startsAt: '2026-12-17T10:00:00Z',
    endsAt: '2026-12-17T11:00:00Z',
    note: null,
    agreedPriceCents: 0,
    paymentRequired: false,
    status: 'PENDING',
    allowedActions: ['CONFIRM', 'REJECT'],
    createdAt: '2026-12-14T11:00:00Z',
  },
  {
    id: 'tutor-booking-203',
    serviceId: 'svc-2',
    slotId: 'slot-203',
    studentKeycloakId: 'student-kc-203',
    tutorKeycloakId: 'tutor-kc-1',
    studentName: 'Sebastián Ortiz',
    tutorName: 'Kevin Tenorio',
    serviceTitle: 'Bases de Datos · PostgreSQL',
    subject: 'Bases de Datos',
    startsAt: '2026-12-18T14:00:00Z',
    endsAt: '2026-12-18T15:00:00Z',
    note: 'Revisión de índices y consultas JOIN.',
    agreedPriceCents: 0,
    paymentRequired: false,
    status: 'CONFIRMED',
    allowedActions: ['CANCEL'],
    createdAt: '2026-12-13T16:20:00Z',
  },
  {
    id: 'tutor-booking-204',
    serviceId: 'svc-2',
    slotId: 'slot-204',
    studentKeycloakId: 'student-kc-204',
    tutorKeycloakId: 'tutor-kc-1',
    studentName: 'Camila Zambrano',
    tutorName: 'Kevin Tenorio',
    serviceTitle: 'Bases de Datos · PostgreSQL',
    subject: 'Bases de Datos',
    startsAt: '2026-12-12T16:00:00Z',
    endsAt: '2026-12-12T17:00:00Z',
    note: 'Modelado entidad-relación',
    agreedPriceCents: 0,
    paymentRequired: false,
    status: 'REJECTED',
    allowedActions: [],
    reasonCode: 'TUTOR_REJECTED',
    createdAt: '2026-12-11T08:45:00Z',
  },
];

export class BookingsMockAdapter implements BookingsPort {
  private readonly requestedSlots = new Set<string>();
  private readonly takenSlots = new Set<string>();
  private bookings: BookingResponse[];

  constructor(options?: {
    readonly takenSlotIds?: readonly string[];
    readonly initialBookings?: readonly BookingResponse[];
  }) {
    for (const id of options?.takenSlotIds ?? []) {
      this.takenSlots.add(id);
    }
    this.bookings = [...(options?.initialBookings ?? INITIAL_MOCK_BOOKINGS)];
  }

  async createBooking(
    payload: CreateBookingPayload,
    _options: CreateBookingOptions,
  ): Promise<BookingResponse> {
    await new Promise((resolve) => setTimeout(resolve, 200));

    if (this.takenSlots.has(payload.slotId)) {
      throw new SlotTakenError();
    }
    if (this.requestedSlots.has(payload.slotId)) {
      throw new DuplicateBookingError();
    }

    this.requestedSlots.add(payload.slotId);
    const now = new Date();
    const endsAt = new Date(now.getTime() + 60 * 60 * 1000);

    const created: BookingResponse = {
      id: `booking-${payload.slotId}`,
      serviceId: payload.serviceId,
      slotId: payload.slotId,
      studentKeycloakId: 'mock-student-keycloak-id',
      tutorKeycloakId: 'mock-tutor-keycloak-id',
      studentName: 'Estudiante UCE',
      tutorName: 'Sarith Mijal',
      serviceTitle: 'Tutoría académica',
      startsAt: now.toISOString(),
      endsAt: endsAt.toISOString(),
      note: payload.note ?? null,
      agreedPriceCents: 0,
      paymentRequired: false,
      status: 'PENDING',
      allowedActions: ['CANCEL'],
      createdAt: now.toISOString(),
    };

    this.bookings = [created, ...this.bookings];
    return created;
  }

  async listMine(params: ListMyBookingsParams = {}): Promise<Page<BookingResponse>> {
    await new Promise((resolve) => setTimeout(resolve, 150));

    const filtered = params.status
      ? this.bookings.filter((item) => item.status === params.status)
      : this.bookings;

    const page = Math.max(0, params.page ?? 0);
    const size = Math.max(1, params.size ?? 10);
    const start = page * size;
    const content = filtered.slice(start, start + size);
    const totalElements = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalElements / size));

    return {
      content,
      page,
      size,
      totalElements,
      totalPages,
    };
  }

  async cancelBooking(
    bookingId: string,
    payload?: CancelBookingPayload,
  ): Promise<BookingResponse> {
    await new Promise((resolve) => setTimeout(resolve, 200));

    const index = this.bookings.findIndex((item) => item.id === bookingId);
    if (index === -1) {
      throw new Error('La reserva no existe.');
    }

    const updated: BookingResponse = {
      ...this.bookings[index],
      status: 'CANCELLED',
      allowedActions: [],
      cancellationActor: 'STUDENT',
      reasonCode: payload?.reason?.trim() ? 'STUDENT_CANCELLED' : 'STUDENT_CANCELLED',
      updatedAt: new Date().toISOString(),
    };

    this.bookings = [
      ...this.bookings.slice(0, index),
      updated,
      ...this.bookings.slice(index + 1),
    ];

    return updated;
  }

  async confirmBooking(bookingId: string): Promise<BookingResponse> {
    await new Promise((resolve) => setTimeout(resolve, 200));

    const index = this.bookings.findIndex((item) => item.id === bookingId);
    if (index === -1) {
      throw new Error('La solicitud de reserva no existe.');
    }

    const target = this.bookings[index];
    if (this.takenSlots.has(target.slotId)) {
      throw new SlotTakenError();
    }
    if (target.status !== 'PENDING') {
      throw new InvalidBookingTransitionError();
    }

    this.takenSlots.add(target.slotId);
    const nowIso = new Date().toISOString();

    const updated: BookingResponse = {
      ...target,
      status: 'CONFIRMED',
      allowedActions: ['CANCEL'],
      updatedAt: nowIso,
    };

    this.bookings = this.bookings.map((item, idx) => {
      if (idx === index) return updated;
      if (item.slotId === target.slotId && item.status === 'PENDING') {
        return {
          ...item,
          status: 'REJECTED',
          allowedActions: [],
          reasonCode: 'SLOT_ASSIGNED_TO_ANOTHER_BOOKING',
          updatedAt: nowIso,
        };
      }
      return item;
    });

    return updated;
  }

  async rejectBooking(
    bookingId: string,
    payload?: RejectBookingPayload,
  ): Promise<BookingResponse> {
    await new Promise((resolve) => setTimeout(resolve, 200));

    const index = this.bookings.findIndex((item) => item.id === bookingId);
    if (index === -1) {
      throw new Error('La solicitud de reserva no existe.');
    }

    const target = this.bookings[index];
    if (target.status !== 'PENDING') {
      throw new InvalidBookingTransitionError();
    }

    const updated: BookingResponse = {
      ...target,
      status: 'REJECTED',
      allowedActions: [],
      reasonCode: payload?.reason?.trim() ? 'TUTOR_REJECTED' : 'TUTOR_REJECTED',
      updatedAt: new Date().toISOString(),
    };

    this.bookings = [
      ...this.bookings.slice(0, index),
      updated,
      ...this.bookings.slice(index + 1),
    ];

    return updated;
  }
}

export const bookingsMockAdapter: BookingsPort = new BookingsMockAdapter();