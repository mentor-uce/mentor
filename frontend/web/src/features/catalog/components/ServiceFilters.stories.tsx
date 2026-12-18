import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ServiceSearchFilters } from '@/ports';
import { SearchBox, ServiceFilters } from './ServiceFilters';

const InteractiveFilters = () => {
  const [filters, setFilters] = useState<ServiceSearchFilters>({});
  return (
    <ServiceFilters
      filters={filters}
      onChange={setFilters}
      onApply={() => undefined}
      onClear={() => setFilters({})}
    />
  );
};

const SearchBoxDemo = () => {
  const [value, setValue] = useState('');
  return (
    <div style={{ width: 360 }}>
      <SearchBox value={value} onChange={setValue} />
    </div>
  );
};

const meta = {
  title: 'Catalog/ServiceFilters',
  component: ServiceFilters,
  parameters: {
    docs: {
      description: {
        component:
          'Filter panel of the tutoring search. The modality chips edit a draft; ' +
          '"Aplicar filtros" commits it and "Limpiar" clears every filter.',
      },
    },
  },
  decorators: [
    (Story) => (
      <div style={{ width: 320 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    filters: {},
    onChange: () => undefined,
    onApply: () => undefined,
    onClear: () => undefined,
  },
  argTypes: {
    onApply: { action: 'apply' },
    onClear: { action: 'clear' },
  },
} satisfies Meta<typeof ServiceFilters>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Nothing selected. */
export const Empty: Story = {};

/** A modality is already selected. */
export const WithModality: Story = { args: { filters: { modality: 'VIRTUAL' } } };

/** Interactive: chips toggle their selection like in the search page. */
export const Interactive: Story = { render: () => <InteractiveFilters /> };

/** Free-text search input (`subject` filter). */
export const Search: StoryObj<typeof SearchBox> = { render: () => <SearchBoxDemo /> };
