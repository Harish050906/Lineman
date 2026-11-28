/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Source Serif 4"', 'Georgia', 'serif'],
        sans: ['Inter', '"Noto Sans Tamil"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        tamil: ['"Noto Sans Tamil"', 'Inter', 'sans-serif'],
      },
      colors: {
        terminal: {
          bg: '#0F172A',
          card: '#1E293B',
          border: '#334155',
        },
        console: {
          bg: '#F7F5F0',
          card: '#FFFFFF',
          border: '#E2DDD5',
        },
        utility: {
          blue: '#1D4ED8',
        },
      },
    },
  },
  plugins: [],
};
