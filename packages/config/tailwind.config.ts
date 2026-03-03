import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    '../../apps/*/app/**/*.{ts,tsx}',
    '../../apps/*/components/**/*.{ts,tsx}',
    '../../packages/*/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};

export default config;
