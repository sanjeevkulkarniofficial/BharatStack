/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['Inter', 'Segoe UI', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Cascadia Code', 'Fira Code', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        bento: '0 1px 2px rgba(15, 23, 42, 0.04)',
        'bento-hover': '0 12px 32px -14px rgba(15, 23, 42, 0.12), 0 2px 6px -2px rgba(15, 23, 42, 0.05)',
        popover: '0 20px 44px -16px rgba(15, 23, 42, 0.18), 0 4px 12px -4px rgba(15, 23, 42, 0.08)',
        glowCyan: '0 8px 22px -8px rgba(8, 145, 178, 0.35)',
        glowIndigo: '0 8px 22px -8px rgba(79, 70, 229, 0.35)',
        glowAmber: '0 8px 22px -8px rgba(217, 119, 6, 0.32)',
        glowRose: '0 8px 22px -8px rgba(225, 29, 72, 0.32)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.375rem',
      },
    },
  },
  plugins: [],
};
