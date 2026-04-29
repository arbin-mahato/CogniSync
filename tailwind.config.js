/** @type {import('tailwindcss').Config} */
import typography from '@tailwindcss/typography';

const config = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx}", // ✅ include your src folder
    "./components/**/*.{js,ts,jsx,tsx}", // ✅ include global components
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#0ea5e9',
          50: '#f0f9ff',
          100: '#e0f2fe',
        },
        accent: '#065f46',
        muted: '#6b7280',
        surface: '#ffffff',
        'grok-border': '#e6edf3',
        'grok-bg': '#f7fafc',
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
        ],
      },
      boxShadow: {
        grok: '0 1px 0 rgba(2,6,23,0.04), 0 6px 18px rgba(2,6,23,0.08)'
      }
    },
  },
  plugins: [
    typography,
  ],
};

export default config;
