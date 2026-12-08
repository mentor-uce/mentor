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
  /** "Ver perfil" action (service/tutor detail, MEN-114). */
  readonly onViewProfile?: (service: ServiceResponse) => void;
}

const Stars: React.FC<{ rating: number | null }> = ({ rating }) => {
  const filled = Math.round(rating ?? 0);
  return (
    <span aria-hidden="true" className="inline-flex text-xs leading-none">
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= filled ? 'text-amber-400' : 'text-slate-300'}>
          ★
        </span>
      ))}
    </span>
  );
};

/** Reusable tutoring service card, following the Figma "Buscar tutorías" result card. */
export const ServiceCard: React.FC<ServiceCardProps> = ({
  service,
  now,
  onRequest,
  onViewProfile,
}) => {
  const { tutor } = service;
  const tutorName = `${tutor.firstName} ${tutor.lastName}`;
  const isFree = service.sessionPriceCents === 0;
  const rating = tutor.ratingAverage === null ? null : tutor.ratingAverage.toFixed(1).replace('.', ',');

  return (
    <CardContainer variant="bordered" className="flex h-full flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <Avatar name={tutorName} src={tutor.avatarUrl ?? undefined} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-sm font-bold text-noche">{tutorName}</p>
          <p className="flex items-center gap-1.5 font-sans text-xs text-slate-500">
            <Stars rating={tutor.ratingAverage} />
            <span>
              {rating === null || tutor.ratingCount === 0
                ? 'Sin reseñas'
                : `${rating} · ${tutor.ratingCount} ${tutor.ratingCount === 1 ? 'reseña' : 'reseñas'}`}
            </span>
          </p>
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
        <span className="font-heading text-sm font-bold text-indigo">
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
