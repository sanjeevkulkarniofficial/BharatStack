/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#040712',
          900: '#070C1D',
          800: '#0D1429',
          700: '#15203E',
        },
        cyber: {
          cyan: '#22D3EE',
          indigo: '#818CF8',
          emerald: '#10B981',
          amber: '#F59E0B',
          rose: '#F43F5E',
        },
      },
      boxShadow: {
        glowCyan: '0 0 28px -6px rgba(34, 211, 238, 0.45)',
        glowIndigo: '0 0 28px -6px rgba(129, 140, 248, 0.45)',
        glowAmber: '0 0 28px -6px rgba(245, 158, 11, 0.4)',
        glowRose: '0 0 28px -6px rgba(244, 63, 94, 0.45)',
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Cascadia Code', 'Fira Code', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
