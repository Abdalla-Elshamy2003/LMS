/**
 * The one place the droos palette, type and motion are defined. Tailwind reads it (tailwind.config.js) and
 * so do charts and inline SVG (lib/chartTheme.js), so a colour never has to be typed twice.
 *
 * The four inks come straight from the logo: blue, mint, grape and the gold dot. Neutrals are navy-tinted.
 */
const brand = {
  50: '#EEF5FF', 100: '#D9E8FF', 200: '#B5D2FF', 300: '#85B4FF', 400: '#4C8EFF', 500: '#1F75FF',
  600: '#0A6CFF', 700: '#0052D6', 800: '#0A3DBF', 900: '#0B2E8A', 950: '#0B1F4D',
}
const mint = {
  50: '#EBFDFA', 100: '#CFFAF4', 200: '#A1F3E9', 300: '#62E7DA', 400: '#12D6C5', 500: '#06B8AA',
  600: '#04938A', 700: '#08756F', 800: '#0C5D59', 900: '#0E4D4A', 950: '#042F2E',
}
const grape = {
  50: '#F4F1FF', 100: '#EAE4FF', 200: '#D7CCFF', 300: '#BBA6FF', 400: '#A07FFB', 500: '#8B5CF6',
  600: '#7440E6', 700: '#6130C6', 800: '#5029A1', 900: '#432682', 950: '#28154F',
}
const sun = {
  50: '#FFFAEB', 100: '#FEF0C7', 200: '#FDE08A', 300: '#FCCB4D', 400: '#FBBF24', 500: '#F0A30B',
  600: '#C97D06', 700: '#A05A09', 800: '#84470F', 900: '#6F3B12', 950: '#401E05',
}
const ink = {
  50: '#F5F8FD', 100: '#EBF0F8', 200: '#D8E0EE', 300: '#B9C5DA', 400: '#66758F', 500: '#56647F',
  600: '#414E69', 700: '#2D3954', 800: '#1A2643', 900: '#0B1F4D', 950: '#07142F',
}

export const palette = { brand, mint, grape, sun, ink }

/**
 * Tailwind colour families. The stock blue/teal/violet families are pointed at the logo inks so a stray
 * `sky-500` or `violet-600` can never introduce an off-brand hue. State colours (emerald, amber, rose) stay
 * Tailwind's own: they mean success, warning and danger everywhere.
 */
export const colors = {
  brand, mint, grape, sun, ink,
  board: { DEFAULT: '#FFFFFF', edge: '#D8E0EE', ghost: '#EEF3FA', tray: '#C9D3E3' },
  sky: brand, blue: brand, indigo: grape, violet: grape, purple: grape, cyan: mint, teal: mint,
}

export const fonts = {
  sans: ['Rubik', 'system-ui', 'sans-serif'],
  display: ['"Baloo Bhaijaan 2"', 'Rubik', 'sans-serif'],
  brand: ['"Baloo Bhaijaan 2"', 'Rubik', 'sans-serif'],
  marker: ['"Playpen Sans Arabic"', '"Baloo Bhaijaan 2"', 'cursive'],
}

export const shadows = {
  soft: '0 1px 2px rgba(11,31,77,0.06), 0 6px 16px -6px rgba(11,31,77,0.12)',
  card: '0 1px 2px rgba(11,31,77,0.05), 0 10px 24px -12px rgba(11,31,77,0.16)',
  glow: '0 1px 2px rgba(10,61,191,0.24), 0 10px 22px -10px rgba(10,108,255,0.55)',
  pin: '0 2px 3px rgba(11,31,77,0.10), 0 14px 22px -14px rgba(11,31,77,0.35)',
  lift: '0 4px 6px rgba(11,31,77,0.08), 0 22px 34px -18px rgba(11,31,77,0.38)',
}

export const radii = { '2xl': '1rem', '3xl': '1.5rem' }

export const motion = {
  keyframes: {
    shimmer: { '100%': { transform: 'translateX(100%)' } },
  },
  animation: {},
}
