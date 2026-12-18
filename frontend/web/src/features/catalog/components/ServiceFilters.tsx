import React from 'react';
import type { ServiceModality, ServiceSearchFilters } from '@/ports';
import { Button, Input } from '@/shared/ui';

export interface ServiceFiltersProps {
  readonly filters: ServiceSearchFilters;
  readonly onChange: (next: ServiceSearchFilters) => void;
  /** "Aplicar filtros": commits the draft selection to the search. */
  readonly onApply: () => void;
  /** "Limpiar": clears every filter. */
  readonly onClear: () => void;
}

const MODALITIES: ReadonlyArray<{ value: ServiceModality; label: string }> = [
  { value: 'VIRTUAL', label: 'Online' },
  { value: 'IN_PERSON', label: 'Presencial' },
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

/** Filter panel for the tutoring search (modality). */
export const ServiceFilters: React.FC<ServiceFiltersProps> = ({
  filters,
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
      <Group label="Modalidad">
        {MODALITIES.map((m) => (
          <Chip key={m.value} selected={filters.modality === m.value} onClick={() => toggle('modality', m.value)}>
            {m.label}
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

/** Free-text search input (`subject` filter). */
export const SearchBox: React.FC<SearchBoxProps> = ({ value, onChange }) => (
  <Input
    type="search"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder="Buscar por materia"
    aria-label="Buscar tutorías"
  />
);
