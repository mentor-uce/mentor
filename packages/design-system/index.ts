/**
 * @mentor/design-system
 *
 * Single source of truth for Mentor's official visual design tokens (MEN-27).
 * Shared across `frontend/web`, `frontend/landing`, and future microfrontends
 * (`mfe-tutoring`, `mfe-admin`).
 */

export const MENTOR_COLORS = Object.freeze({
  noche: '#0B1120',
  hielo: '#EDF5F8',
  indigo: '#5B5CE6',
  indigoHover: '#4A4BD4',
  indigoSoft: '#EEF0FD',
  turquesa: '#2DD4BF',
  turquesaSoft: '#CCFBF1',
  turquesaProfundo: '#0D9488',
  cielo: '#38BDF8',
  cieloSoft: '#E0F2FE',
  surface: '#FFFFFF',
  border: '#DCE8EE',
});

export const MENTOR_GRADIENTS = Object.freeze({
  cinta: 'linear-gradient(135deg, #38BDF8 0%, #5B5CE6 100%)',
  ruta: 'linear-gradient(135deg, #2DD4BF 0%, #38BDF8 100%)',
});

export const MENTOR_TYPOGRAPHY = Object.freeze({
  fontFamily: {
    heading: "'Poppins', sans-serif",
    sans: "'Inter', sans-serif",
  },
  weights: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
    extrabold: 800,
  },
  tracking: {
    label: '0.08em',
    headingTight: '-0.02em',
  },
});

export const MENTOR_RADII = Object.freeze({
  sm: '4px',
  md: '8px',
  btn: '10px',
  input: '10px',
  card: '16px',
  modal: '24px',
  pill: '9999px',
});

export const MENTOR_SHADOWS = Object.freeze({
  card: '0 2px 12px -2px rgba(11, 17, 32, 0.06)',
  modal: '0 20px 40px -12px rgba(11, 17, 32, 0.18)',
});

export const MENTOR_TOKENS = Object.freeze({
  colors: MENTOR_COLORS,
  gradients: MENTOR_GRADIENTS,
  typography: MENTOR_TYPOGRAPHY,
  radii: MENTOR_RADII,
  shadows: MENTOR_SHADOWS,
});

export type MentorTokens = typeof MENTOR_TOKENS;
