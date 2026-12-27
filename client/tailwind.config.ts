import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        paper: 'var(--bg-primary)',
        surface: 'var(--bg-surface)',
        subtle: 'var(--bg-subtle)',
        ink: 'var(--text-primary)',
        umber: 'var(--text-secondary)',
        terracotta: 'var(--accent-primary)',
        forest: 'var(--accent-secondary)',
        amber: 'var(--accent-kids)',
        border: 'var(--border-subtle)',
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        serif: ['Lora', 'Georgia', 'serif'],
        urdu: ['Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', 'Tahoma', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
