import type { Config } from 'tailwindcss'
import { MFC_THEME } from './lib/mfc/palette'

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        /* CSS-variable driven — auto-switch with .dark / .light class */
        'maze-black':  'rgb(var(--bg) / <alpha-value>)',
        'maze-dark':   'rgb(var(--surface) / <alpha-value>)',
        'maze-gray':   'rgb(var(--gray) / <alpha-value>)',
        'maze-border': 'rgb(var(--border) / <alpha-value>)',
        'maze-cream':  'rgb(var(--text) / <alpha-value>)',
        'maze-muted':  'rgb(var(--muted) / <alpha-value>)',
        'maze-lime':   'rgb(var(--lime) / <alpha-value>)',
        /* Fixed colors — never change with theme */
        /* Text and hover colour on accent-filled elements (the white
           buttons). Variables, so a black accent on the light theme gets
           white text instead of black-on-black. */
        'maze-ink':    'rgb(var(--on-accent) / <alpha-value>)',
        'maze-paper':  'rgb(var(--accent-hover) / <alpha-value>)',
        /* The MFC section of the admin: bg-mfc-card, text-mfc-dim… */
        mfc: MFC_THEME,
      },
      borderRadius: {
        'mfc-card': '20px',
        'mfc-ctl': '12px',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace'],
      },
      animation: {
        marquee:    'marquee 25s linear infinite',
        marquee2:   'marquee2 25s linear infinite',
        'fade-up':  'fadeUp 0.6s ease forwards',
        'blink':    'blink 1s step-end infinite',
      },
      keyframes: {
        marquee: {
          '0%':   { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        marquee2: {
          '0%':   { transform: 'translateX(50%)' },
          '100%': { transform: 'translateX(0%)' },
        },
        fadeUp: {
          from: { opacity: '0', transform: 'translateY(30px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
        blink: {
          '0%, 100%': { opacity: '1' },
          '50%':      { opacity: '0' },
        },
      },
      screens: {
        '2xl': '1440px',
        '3xl': '1920px',
      },
    },
  },
  plugins: [],
}

export default config
