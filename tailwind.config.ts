import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/renderer/index.html', './src/renderer/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Core Obsidian Esports Palette (iTero-inspired, clean & high contrast)
        'v-bg': '#0B0D0F',
        'v-panel': '#111417',
        'v-card': '#15191D',
        'v-elevated': '#1C2127',
        'v-border': '#222830',
        'v-border-strong': '#303843',
        'v-text': '#E6EDF3',
        'v-muted': '#8B949E',
        'v-dim': '#636C76',
        'v-accent': '#14B8A6',
        'v-accent-hover': '#2DD4BF',
        'v-win': '#14B8A6',
        'v-loss': '#EF4444',
        'v-gold': '#EAB308',

        // Compatibility aliases mapped cleanly to the new palette
        'm3-surface': '#0B0D0F',
        'm3-surface-low': '#111417',
        'm3-surface-container': '#15191D',
        'm3-surface-high': '#1C2127',
        'm3-surface-highest': '#242A32',
        'm3-on-surface': '#E6EDF3',
        'm3-on-surface-variant': '#8B949E',
        'm3-primary': '#14B8A6',
        'm3-on-primary': '#042F2E',
        'm3-primary-container': '#0F2E2B',
        'm3-on-primary-container': '#5EEAD4',
        'm3-secondary': '#94A3B8',
        'm3-on-secondary': '#0F172A',
        'm3-secondary-container': '#1E252D',
        'm3-on-secondary-container': '#CBD5E1',
        'm3-tertiary': '#EAB308',
        'm3-on-tertiary': '#422006',
        'm3-tertiary-container': '#2E2510',
        'm3-on-tertiary-container': '#FDE047',
        'm3-error': '#F87171',
        'm3-on-error': '#450A0A',
        'm3-error-container': '#361518',
        'm3-on-error-container': '#FCA5A5',
        'm3-outline': '#636C76',
        'm3-outline-variant': '#222830',
      },
      fontFamily: {
        sans: ['"Inter"', '"Segoe UI"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      transitionTimingFunction: {
        m3: 'cubic-bezier(0.2, 0, 0, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
