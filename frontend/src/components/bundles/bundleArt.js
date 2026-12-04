import { palette } from '../../theme/tokens'

/**
 * Ink pair for each teacher in a package, by position — the same teacher keeps the same colour on every screen.
 * `--a` is the bright marker ink (magnets, dots, rims); `--b` is its deep shade, safe under white text and as text on white.
 */
const TINTS = [
  [palette.sun[400], palette.sun[700]],
  [palette.brand[500], palette.brand[700]],
  [palette.mint[400], palette.mint[700]],
  [palette.grape[400], palette.grape[700]],
  [palette.brand[300], palette.brand[800]],
  [palette.mint[300], palette.mint[800]],
]
export const tintFor = (i) => TINTS[i % TINTS.length]

/** CSS variables the package styles read (see bundles.css). */
export const tintStyle = (i) => { const [a, b] = tintFor(i); return { '--a': a, '--b': b } }

/** A short symbol for the subject, shown on a portrait or video that has no image of its own. */
export function glyphFor(subject = '') {
  const s = subject.replace(/[أإآ]/g, 'ا')
  if (/عرب/.test(s)) return 'ض'
  if (/انجليز|انكليز|english/i.test(s)) return 'Aa'
  if (/فيزي/.test(s)) return 'F=ma'
  if (/كيمي/.test(s)) return 'H₂O'
  if (/احيا|بيولوج/.test(s)) return 'DNA'
  if (/علوم/.test(s)) return 'O₂'
  if (/رياض|جبر|هندس/.test(s)) return '∑'
  if (/تاريخ|جغراف|دراسات/.test(s)) return 'ق.م'
  if (/فرنس/.test(s)) return 'Fr'
  return 'أ ب'
}

/** 1-based index in Arabic-Indic digits: ١, ٢ ... */
export const ordinal = (i) => (i + 1).toLocaleString('ar-EG')
