import { colors, fonts, shadows, radii, motion } from './src/theme/tokens.js'

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: fonts,
      colors,
      boxShadow: shadows,
      borderRadius: radii,
      keyframes: motion.keyframes,
      animation: motion.animation,
      transitionTimingFunction: { out: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      backgroundSize: { '200%': '200% 200%' },
    },
  },
  plugins: [],
}
