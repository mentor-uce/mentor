/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Official Mentor Design System Palette (Figma Specs)
        noche: '#0B1120',
        hielo: '#EDF5F8',
        indigo: {
          DEFAULT: '#5B5CE6',
          hover: '#4A4BD4',
          soft: '#EEF0FD',
        },
        turquesa: {
          DEFAULT: '#2DD4BF',
          soft: '#CCFBF1',
        },
        'turquesa-profundo': '#0D9488',
        cielo: {
          DEFAULT: '#38BDF8',
          soft: '#E0F2FE',
        },
        // Semantic aliases for consistent usage across components
        mentor: {
          noche: '#0B1120',
          hielo: '#EDF5F8',
          indigo: '#5B5CE6',
          turquesa: '#2DD4BF',
          'turquesa-profundo': '#0D9488',
          cielo: '#38BDF8',
          surface: '#FFFFFF',
          border: '#DCE8EE',
        },
      },
      fontFamily: {
        // Poppins for headings and bold titles
        heading: ['Poppins', 'sans-serif'],
        // Inter for body text, uppercase tracked labels, and buttons
        sans: ['Inter', 'sans-serif'],
      },
      backgroundImage: {
        // Official Mentor gradients
        'gradient-cinta': 'linear-gradient(135deg, #38BDF8 0%, #5B5CE6 100%)',
        'gradient-ruta': 'linear-gradient(135deg, #2DD4BF 0%, #38BDF8 100%)',
      },
      letterSpacing: {
        label: '0.08em',
      },
      screens: {
        // Official Figma responsive breakpoints
        'mobile-sm': '390px',
        'mobile-lg': '414px',
        tablet: '768px',
        desktop: '1280px',
      },
      borderRadius: {
        card: '16px',
        input: '10px',
        btn: '10px',
      },
      boxShadow: {
        card: '0 2px 12px -2px rgba(11, 17, 32, 0.06)',
      },
    },
  },
  plugins: [],
};
