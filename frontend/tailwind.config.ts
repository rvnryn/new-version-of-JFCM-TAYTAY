import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: '#303D2A',
        secondary: '#4A5E42',
        accent: '#D1B9A5',
        darkText: '#303D2A',
        lightBg: '#f2f2f2',
      },
      fontFamily: {
        sans: ['Arimo', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
export default config