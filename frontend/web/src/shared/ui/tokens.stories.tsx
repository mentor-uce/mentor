import type { Meta, StoryObj } from '@storybook/react-vite';
import React from 'react';
import {
  MENTOR_COLORS,
  MENTOR_GRADIENTS,
  MENTOR_RADII,
  MENTOR_SHADOWS,
  MENTOR_TYPOGRAPHY,
} from './tokens';

/**
 * Design System / Tokens (MEN-129)
 *
 * Visual reference of the official Mentor tokens. Every value is read from
 * `@mentor/design-system`, so this page stays in sync with the package.
 */

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="mb-10">
    <h2 className="mb-4 font-heading text-xl font-bold text-noche">{title}</h2>
    {children}
  </section>
);

const Label: React.FC<{ name: string; value: string }> = ({ name, value }) => (
  <div className="mt-2">
    <p className="text-sm font-semibold text-noche">{name}</p>
    <p className="font-mono text-xs text-slate-500">{value}</p>
  </div>
);

const TokensPage: React.FC = () => (
  <div className="min-h-screen bg-hielo p-8 font-sans text-noche">
    <h1 className="mb-8 font-heading text-3xl font-extrabold">Mentor Design Tokens</h1>

    <Section title="Colors">
      <div className="grid grid-cols-2 gap-6 tablet:grid-cols-4 desktop:grid-cols-6">
        {Object.entries(MENTOR_COLORS).map(([name, value]) => (
          <div key={name}>
            <div
              className="h-20 rounded-card border border-mentor-border shadow-card"
              style={{ background: value }}
            />
            <Label name={name} value={value} />
          </div>
        ))}
      </div>
    </Section>

    <Section title="Gradients">
      <div className="grid grid-cols-1 gap-6 tablet:grid-cols-2">
        {Object.entries(MENTOR_GRADIENTS).map(([name, value]) => (
          <div key={name}>
            <div className="h-24 rounded-card shadow-card" style={{ background: value }} />
            <Label name={name} value={value} />
          </div>
        ))}
      </div>
    </Section>

    <Section title="Typography">
      <div className="space-y-4 rounded-card bg-white p-6 shadow-card">
        {Object.entries(MENTOR_TYPOGRAPHY.fontFamily).map(([name, family]) => (
          <div key={name}>
            <p className="text-3xl" style={{ fontFamily: family }}>
              Tutorías entre pares UCE
            </p>
            <Label name={`fontFamily.${name}`} value={family} />
          </div>
        ))}
        <div className="flex flex-wrap gap-6 pt-2">
          {Object.entries(MENTOR_TYPOGRAPHY.weights).map(([name, weight]) => (
            <div key={name}>
              <p className="text-lg" style={{ fontWeight: weight }}>
                Aa
              </p>
              <Label name={name} value={String(weight)} />
            </div>
          ))}
        </div>
      </div>
    </Section>

    <Section title="Radii">
      <div className="flex flex-wrap gap-6">
        {Object.entries(MENTOR_RADII).map(([name, value]) => (
          <div key={name}>
            <div className="h-16 w-16 bg-indigo" style={{ borderRadius: value }} />
            <Label name={name} value={value} />
          </div>
        ))}
      </div>
    </Section>

    <Section title="Shadows">
      <div className="flex flex-wrap gap-8">
        {Object.entries(MENTOR_SHADOWS).map(([name, value]) => (
          <div key={name}>
            <div className="h-24 w-40 rounded-card bg-white" style={{ boxShadow: value }} />
            <Label name={name} value={value} />
          </div>
        ))}
      </div>
    </Section>
  </div>
);

const meta = {
  title: 'Design System/Tokens',
  component: TokensPage,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof TokensPage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
