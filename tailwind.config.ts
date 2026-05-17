import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        soil: '#1a1208',
        earth: '#2d1f0a',
        bark: '#4a3520',
        clay: '#8a6240',
        leaf: '#2d6a2f',
        'leaf-2': '#3d8c40',
        'leaf-3': '#4caf50',
        sprout: '#86efac',
        'sprout-dim': '#5fb87a',
        gold: '#c8962a',
        amber: '#f59e0b',
        rust: '#c2410c',
        cream: '#f5f0e8',
        paper: '#fafaf7',
        mist: '#e8f0e9',
        sky: '#3b82f6',
        danger: '#dc2626',
      },
      fontFamily: {
        display: ['var(--font-fraunces)', 'serif'],
        sans: ['var(--font-dm-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains)', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 0.25s ease-out',
        'slide-up': 'slideUp 0.35s cubic-bezier(0.2, 0.7, 0.2, 1)',
        'floaty': 'floaty 3s ease-in-out infinite',
        'spin-slow': 'spin 1.5s linear infinite',
      },
      keyframes: {
        fadeIn: {
          'from': { opacity: '0', transform: 'translateY(8px)' },
          'to': { opacity: '1', transform: 'translateY(0)' },
        },
        slideUp: {
          'from': { opacity: '0', transform: 'translateY(20px)' },
          'to': { opacity: '1', transform: 'translateY(0)' },
        },
        floaty: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
    },
  },
  plugins: [],
}
export default config
