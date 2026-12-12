/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0F2A2E', pine: '#1D4C53', mist: '#EEF3F2', stub: '#FFB703',
        muted: '#5B6B6E', line: '#CFDAD8', danger: '#B3261E', ok: '#1F7A4D',
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        sans: ['"Instrument Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
