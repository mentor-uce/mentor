import type { Preview } from '@storybook/react-vite';
import { MENTOR_COLORS } from '@design-system/index';

// Tailwind layers and Mentor CSS variables, same entry stylesheet as the app.
import '../src/styles/globals.css';

const preview: Preview = {
  parameters: {
    layout: 'centered',
    controls: {
      matchers: {
        color: /(background|color)$/i,
      },
    },
    backgrounds: {
      options: {
        hielo: { name: 'Hielo', value: MENTOR_COLORS.hielo },
        surface: { name: 'Surface', value: MENTOR_COLORS.surface },
        noche: { name: 'Noche', value: MENTOR_COLORS.noche },
      },
    },
    viewport: {
      // Official Figma breakpoints (see tailwind.config.js `screens`).
      options: {
        mobileSm: { name: 'Mobile S (390)', styles: { width: '390px', height: '844px' }, type: 'mobile' },
        mobileLg: { name: 'Mobile L (414)', styles: { width: '414px', height: '896px' }, type: 'mobile' },
        tablet: { name: 'Tablet (768)', styles: { width: '768px', height: '1024px' }, type: 'tablet' },
        desktop: { name: 'Desktop (1280)', styles: { width: '1280px', height: '800px' }, type: 'desktop' },
      },
    },
  },
  initialGlobals: {
    backgrounds: { value: 'hielo' },
  },
};

export default preview;
