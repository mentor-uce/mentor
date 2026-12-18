import React from 'react';
import type { ServiceResponse } from '@/ports';
import { Avatar, Badge, Button, CardContainer } from '@/shared/ui';
import { formatNextSlot, formatPriceCents } from '../model/buildSearchParams';

export interface ServiceCardProps {
  readonly service: ServiceResponse;
  /** Reference time for "Hoy"/"Mañana" labels (injectable for tests). */
  readonly now?: Date;
  /** "Solicitar tutoría" action (booking flow, later tasks). */
  readonly onRequest?: (service: ServiceResponse) => void;
  /** "Ver perfil" action: opens the service detail (MEN-114). */
  readonly onViewProfile?: (service: ServiceResponse) => void;
}

/** Reusable tutoring service card, following the Figma "Buscar tutorías" result card. */
export const ServiceCard: React.FC<ServiceCardProps> = ({
  service,
  now,
  onRequest,
  onViewProfile,
}) => {
  const { tutor } = service;
  const tutorName = tutor.fullName ?? 'Tutor';
  const isFree = service.sessionPriceCents === 0;

  return (
    <CardContainer variant="bordered" className="flex h-full flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <Avatar name={tutorName} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-sm font-bold text-noche">{tutorName}</p>
          <p className="truncate font-sans text-xs text-slate-500">{service.subject}</p>
        </div>
        <Badge variant={service.modality === 'VIRTUAL' ? 'info' : 'confirmed'}>
          {service.modality === 'VIRTUAL' ? 'Online' : 'Presencial'}
        </Badge>
      </div>

      <h3 className="font-sans text-sm font-medium text-noche">{service.title}</h3>

      <div className="flex items-center justify-between gap-3 font-sans text-xs">
        <span className="italic text-slate-500">
          Próximo espacio: {formatNextSlot(service.nextAvailableSlotAt, now)}
        </span>
        <span className="shrink-0 whitespace-nowrap font-heading text-sm font-bold text-indigo">
          {isFree || service.hourlyPriceCents === null
            ? 'Gratis'
            : `${formatPriceCents(service.hourlyPriceCents)} / hora`}
        </span>
      </div>

      <div className="mt-auto grid grid-cols-2 gap-2">
        <Button size="sm" variant="primary" onClick={() => onRequest?.(service)}>
          Solicitar tutoría
        </Button>
        <Button size="sm" variant="outline" onClick={() => onViewProfile?.(service)}>
          Ver perfil
        </Button>
      </div>
    </CardContainer>
  );
};
