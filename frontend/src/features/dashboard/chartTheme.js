import { palette, fonts } from '../../theme/tokens'

/**
 * The one place dashboard charts take their look from, so a chart never types a colour of its own.
 * `series` is the categorical order (the four logo inks); `emphasis` marks the values that need attention.
 */
export const series = [palette.brand[600], palette.mint[600], palette.grape[500], palette.sun[600]]
export const emphasis = { base: palette.brand[600], attention: palette.sun[600] }
export const ringColors = { brand: palette.brand[600], mint: palette.mint[600], sun: palette.sun[600], grape: palette.grape[500] }

const fontFamily = fonts.sans.join(', ')

export const axis = {
  stroke: palette.ink[300],
  tick: { fill: palette.ink[600], fontSize: 12, fontFamily },
  label: { fill: palette.ink[600], fontSize: 12, fontFamily },
}
export const grid = { stroke: palette.ink[200], strokeDasharray: '3 3' }
export const valueLabel = { fill: palette.ink[900], fontSize: 12, fontWeight: 700, fontFamily }
export const tooltip = {
  contentStyle: { borderRadius: 12, border: `1px solid ${palette.ink[200]}`, boxShadow: 'none', fontFamily, fontSize: 13, direction: 'rtl' },
  cursor: { fill: palette.ink[100] },
}

export const fmtCount = (n) => Number(n ?? 0).toLocaleString('ar-EG')
