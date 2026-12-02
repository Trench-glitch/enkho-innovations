/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      colors: {
        // Midnight navy + cloud white neutrals (replaces default slate)
        slate: {
          50: '#F6F8FC',
          100: '#EDF2F9',
          200: '#DCE4F0',
          300: '#BCC8DA',
          400: '#8A9BB5',
          500: '#5F7494',
          600: '#2F4668',
          700: '#1D3253',
          800: '#12223D',
          900: '#0A1630',
          950: '#050D1F',
        },
        // Electric lime accent (replaces default cyan) — used sparingly
        cyan: {
          50: '#F8FFE3',
          100: '#EFFFC2',
          200: '#E3FF8F',
          300: '#D6FF5C',
          400: '#C6FF2E',
          500: '#A8E600',
          600: '#7FB800',
          700: '#5E8A00',
          800: '#455F06',
          900: '#2E3F0A',
          950: '#182204',
        },
        // Steel navy blues (replaces bright default sky)
        sky: {
          300: '#9DB4D8',
          400: '#6F8FC4',
          500: '#4F6FA8',
          950: '#0B1A36',
        },
      },
    },
  },
  plugins: [],
};
