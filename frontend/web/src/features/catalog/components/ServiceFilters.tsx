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
  /** "Apply filters": commits the draft selection to the search. */
  readonly onApply: () => void;
  /** "Clear": clears every filter. */
  readonly onClear: () => void;
}

const MODALITIES: ReadonlyArray<{ value: ServiceModality; label: string }> = [
  { value: 'VIRTUAL', label: 'Online' },
  { value: 'PRESENCIAL', label: 'In person' },
];
const PERIODS: ReadonlyArray<{ value: DayPeriod; label: string }> = [
  { value: 'MORNING', label: 'Morning' },
  { value: 'AFTERNOON', label: 'Afternoon' },
  { value: 'NIGHT', label: 'Night' },
];
const PRICES: ReadonlyArray<{ value: PriceFilter; label: string }> = [
  { value: 'FREE', label: 'Free' },
  { value: 'UP_TO_4', label: 'Up to $4' },
  { value: 'UP_TO_8', label: 'Up to $8 (cap)' },
];
const RATINGS: ReadonlyArray<{ value: 4 | 4.5; label: string }> = [
  { value: 4.5, label: '4.5 or more' },
  { value: 4, label: '4.0 or more' },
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
      aria-label="Search filters"
      role="group"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-base font-bold text-noche">Filters</h2>
        <button
          type="button"
          onClick={onClear}
          className="font-sans text-xs font-semibold text-indigo hover:underline"
        >
          Clear
        </button>
      </div>
      <Group label="Subject">
        {subjects.map((s) => (
          <Chip key={s.id} selected={filters.subjectId === s.id} onClick={() => toggle('subjectId', s.id)}>
            {s.name}
          </Chip>
        ))}
      </Group>
      <Group label="Modality">
        {MODALITIES.map((m) => (
          <Chip key={m.value} selected={filters.modality === m.value} onClick={() => toggle('modality', m.value)}>
            {m.label}
          </Chip>
        ))}
      </Group>
      <Group label="Time of day">
        {PERIODS.map((p) => (
          <Chip key={p.value} selected={filters.period === p.value} onClick={() => toggle('period', p.value)}>
            {p.label}
          </Chip>
        ))}
      </Group>
      <Group label="Price per hour">
        {PRICES.map((p) => (
          <Chip key={p.value} selected={filters.price === p.value} onClick={() => toggle('price', p.value)}>
            {p.label}
          </Chip>
        ))}
      </Group>
      <Group label="Rating">
        {RATINGS.map((r) => (
          <Chip key={r.value} selected={filters.minRating === r.value} onClick={() => toggle('minRating', r.value)}>
            {r.label}
          </Chip>
        ))}
      </Group>
      <Button variant="primary" fullWidth onClick={onApply}>
        Apply filters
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
    placeholder="Search by subject or tutor"
    aria-label="Search tutoring"
  />
);
