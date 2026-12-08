import React from 'react';
import type {
  DayPeriod,
  PriceFilter,
  ServiceModality,
  ServiceSearchFilters,
  ServiceSubjectOption,
} from '@/ports';
import { Button, Input } from '@/shared/ui';

export interface ServiceFiltersProps {
  readonly filters: ServiceSearchFilters;
  readonly subjects: ServiceSubjectOption[];
  readonly onChange: (next: ServiceSearchFilters) => void;
  /** "Aplicar filtros": commits the draft selection to the search. */
  readonly onApply: () => void;
  /** "Limpiar": clears every filter. */
  readonly onClear: () => void;
}

const MODALITIES: ReadonlyArray<{ value: ServiceModality; label: string }> = [
  { value: 'VIRTUAL', label: 'Online' },
  { value: 'PRESENCIAL', label: 'Presencial' },
];
const PERIODS: ReadonlyArray<{ value: DayPeriod; label: string }> = [
  { value: 'MORNING', label: 'Mañana' },
  { value: 'AFTERNOON', label: 'Tarde' },
  { value: 'NIGHT', label: 'Noche' },
];
const PRICES: ReadonlyArray<{ value: PriceFilter; label: string }> = [
  { value: 'FREE', label: 'Gratis' },
  { value: 'UP_TO_4', label: 'Hasta $4' },
  { value: 'UP_TO_8', label: 'Hasta $8 (tope)' },
];
const RATINGS: ReadonlyArray<{ value: 4 | 4.5; label: string }> = [
  { value: 4.5, label: '4,5 o más' },
  { value: 4, label: '4,0 o más' },
];

interface ChipProps {
  readonly selected: boolean;
  readonly onClick: () => void;
  readonly children: React.ReactNode;
}

const Chip: React.FC<ChipProps> = ({ selected, onClick, children }) => (
  <button
    type="button"
    aria-pressed={selected}
    onClick={onClick}
    className={[
      'rounded-full border px-3.5 py-1.5 font-sans text-xs font-semibold transition-colors',
      'focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo',
      selected
        ? 'border-indigo bg-indigo text-white'
        : 'border-mentor-border bg-white text-noche hover:bg-hielo',
    ].join(' ')}
  >
    {children}
  </button>
);

const Group: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <fieldset className="space-y-2">
    <legend className="font-sans text-xs font-semibold uppercase tracking-label text-slate-500">
      {label}
    </legend>
    <div className="flex flex-wrap gap-2">{children}</div>
  </fieldset>
);

/** Filter panel for the tutoring search (subject, modality, period, price, rating). */
export const ServiceFilters: React.FC<ServiceFiltersProps> = ({
  filters,
  subjects,
  onChange,
  onApply,
  onClear,
}) => {
  /** Toggles one filter; any change goes back to the first page. */
  const toggle = <K extends keyof ServiceSearchFilters>(key: K, value: ServiceSearchFilters[K]) =>
    onChange({ ...filters, [key]: filters[key] === value ? undefined : value });

  return (
    <div
      className="space-y-5 rounded-2xl border border-mentor-border bg-white p-5"
      aria-label="Filtros de búsqueda"
      role="group"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-base font-bold text-noche">Filtros</h2>
        <button
          type="button"
          onClick={onClear}
          className="font-sans text-xs font-semibold text-indigo hover:underline"
        >
          Limpiar
        </button>
      </div>
      <Group label="Materia">
        {subjects.map((s) => (
          <Chip key={s.id} selected={filters.subjectId === s.id} onClick={() => toggle('subjectId', s.id)}>
            {s.name}
          </Chip>
        ))}
      </Group>
      <Group label="Modalidad">
        {MODALITIES.map((m) => (
          <Chip key={m.value} selected={filters.modality === m.value} onClick={() => toggle('modality', m.value)}>
            {m.label}
          </Chip>
        ))}
      </Group>
      <Group label="Horario">
        {PERIODS.map((p) => (
          <Chip key={p.value} selected={filters.period === p.value} onClick={() => toggle('period', p.value)}>
            {p.label}
          </Chip>
        ))}
      </Group>
      <Group label="Precio por hora">
        {PRICES.map((p) => (
          <Chip key={p.value} selected={filters.price === p.value} onClick={() => toggle('price', p.value)}>
            {p.label}
          </Chip>
        ))}
      </Group>
      <Group label="Calificación">
        {RATINGS.map((r) => (
          <Chip key={r.value} selected={filters.minRating === r.value} onClick={() => toggle('minRating', r.value)}>
            {r.label}
          </Chip>
        ))}
      </Group>
      <Button variant="primary" fullWidth onClick={onApply}>
        Aplicar filtros
      </Button>
    </div>
  );
};

export interface SearchBoxProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
}

/** Free-text search input (`q`). */
export const SearchBox: React.FC<SearchBoxProps> = ({ value, onChange }) => (
  <Input
    type="search"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder="Buscar por materia o tutor"
    aria-label="Buscar tutorías"
  />
);
