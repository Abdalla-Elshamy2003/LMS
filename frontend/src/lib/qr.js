import QRCode from 'qrcode'
import { colors, palette } from '../theme/tokens'

/** Renders a QR code encoding `text` as a data: URL PNG, ready for an <img src>. Navy ink on white unless told otherwise. */
export async function qrDataUrl(text, opts = {}) {
  return QRCode.toDataURL(text, {
    width: opts.width || 220,
    margin: 1,
    color: { dark: opts.dark || palette.ink[900], light: opts.light || colors.board.DEFAULT },
  })
}
