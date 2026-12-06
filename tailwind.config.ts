import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/renderer/index.html',
    './src/renderer/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        'm3-surface': '#0E1511',
        'm3-surface-low': '#161D19',
        'm3-surface-container': '#1A221D',
        'm3-surface-high': '#242C27',
        'm3-surface-highest': '#2F3732',
        'm3-on-surface': '#DDE5DE',
        'm3-on-surface-variant': '#BFC9C0',
        'm3-primary': '#7EDA9E',
        'm3-on-primary': '#00391D',
        'm3-primary-container': '#00522C',
        'm3-on-primary-container': '#9AF7B9',
        'm3-secondary': '#B5CCB9',
        'm3-on-secondary': '#213527',
        'm3-secondary-container': '#374B3D',
        'm3-on-secondary-container': '#D1E8D5',
        'm3-tertiary': '#D8C58D',
        'm3-on-tertiary': '#3B2F05',
        'm3-tertiary-container': '#53451A',
        'm3-on-tertiary-container': '#F5E1A7',
        'm3-error': '#FFB4AB',
        'm3-on-error': '#690005',
        'm3-error-container': '#93000A',
        'm3-on-error-container': '#FFDAD6',
        'm3-outline': '#8A938C',
        'm3-outline-variant': '#404942',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        'm3-card': '28px',
        'm3-module': '16px',
      },
      transitionTimingFunction: {
        m3: 'cubic-bezier(0.2, 0, 0, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
