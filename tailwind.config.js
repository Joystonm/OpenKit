/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: 'rgb(var(--c-paper) / <alpha-value>)',
        card: 'rgb(var(--c-card) / <alpha-value>)',
        ink: {
          DEFAULT: 'rgb(var(--c-ink) / <alpha-value>)',
          600: 'rgb(var(--c-ink-600) / <alpha-value>)',
          400: 'rgb(var(--c-ink-400) / <alpha-value>)',
          200: 'rgb(var(--c-ink-200) / <alpha-value>)',
        },
        accent: {
          yellow: 'rgb(var(--c-accent-yellow) / <alpha-value>)',
          blue: 'rgb(var(--c-accent-blue) / <alpha-value>)',
          coral: 'rgb(var(--c-accent-coral) / <alpha-value>)',
          mint: 'rgb(var(--c-accent-mint) / <alpha-value>)',
        },
        line: 'rgb(var(--c-ink) / <alpha-value>)',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['Inter', '"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderWidth: {
        DEFAULT: '2px',
        3: '3px',
        4: '4px',
        5: '5px',
        6: '6px',
        8: '8px',
      },
      borderRadius: {
        none: '0px',
        sm: '4px',
        DEFAULT: '8px',
        md: '10px',
        lg: '14px',
        xl: '20px',
        full: '9999px',
      },
      // Tailwind 3 ships outline-0/1/2/4/8 — the design system uses a 3px ring.
      outlineWidth: {
        0: '0px',
        1: '1px',
        2: '2px',
        3: '3px',
        4: '4px',
        8: '8px',
      },
      boxShadow: {
        brutal: '4px 4px 0 0 rgb(var(--c-ink) / 1)',
        'brutal-sm': '2px 2px 0 0 rgb(var(--c-ink) / 1)',
        'brutal-lg': '6px 6px 0 0 rgb(var(--c-ink) / 1)',
        'brutal-xl': '10px 10px 0 0 rgb(var(--c-ink) / 1)',
        'brutal-yellow': '5px 5px 0 0 rgb(var(--c-accent-yellow) / 1)',
        'brutal-blue': '5px 5px 0 0 rgb(var(--c-accent-blue) / 1)',
        'brutal-coral': '5px 5px 0 0 rgb(var(--c-accent-coral) / 1)',
        'brutal-mint': '5px 5px 0 0 rgb(var(--c-accent-mint) / 1)',
        'brutal-press': '2px 2px 0 0 rgb(var(--c-ink) / 1)',
      },
      keyframes: {
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'pop-in': {
          '0%': { opacity: '0', transform: 'scale(0.97)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      animation: {
        'slide-up': 'slide-up 240ms ease-out both',
        'fade-in': 'fade-in 180ms ease-out both',
        'pop-in': 'pop-in 180ms ease-out both',
        marquee: 'marquee 30s linear infinite',
      },
    },
  },
  plugins: [],
}
