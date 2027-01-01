import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { colors } from '../theme/tokens'

/**
 * Photographs a DOM element. The PDF is built from this picture rather than from text primitives, which sidesteps
 * Arabic RTL shaping and font embedding entirely: the browser has already laid out and shaped the Arabic correctly.
 */
const capture = (element, scale) => html2canvas(element, { scale, useCORS: true, backgroundColor: colors.board.DEFAULT, logging: false })

const a4 = (orientation) => new jsPDF({ orientation, unit: 'mm', format: 'a4' })

/**
 * Exports a DOM element to a portrait A4 PDF and triggers a download; a tall element runs over several pages.
 * The element should be sized like a page (see `.pdf-page` usage in report components).
 */
export async function exportElementToPdf(element, filename = 'report.pdf') {
  if (!element) return
  const canvas = await capture(element, 2)

  const pdf = a4('portrait')
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  // Cut the picture into one slice per page and store each slice as a JPEG: the whole PNG on every page made a
  // one-page report ~18 MB, far too big to send to a parent.
  const slicePx = Math.floor((pageHeight * canvas.width) / pageWidth)
  for (let top = 0, page = 0; top < canvas.height; top += slicePx, page++) {
    const h = Math.min(slicePx, canvas.height - top)
    const slice = document.createElement('canvas')
    slice.width = canvas.width; slice.height = h
    const ctx = slice.getContext('2d')
    ctx.fillStyle = colors.board.DEFAULT; ctx.fillRect(0, 0, slice.width, h)
    ctx.drawImage(canvas, 0, top, canvas.width, h, 0, 0, canvas.width, h)
    if (page > 0) pdf.addPage()
    pdf.addImage(slice.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, pageWidth, (h * pageWidth) / canvas.width, undefined, 'FAST')
  }

  pdf.save(filename)
}

/** Landscape variant sized for single-page documents like certificates: the picture is fitted and centred. */
export async function exportElementToPdfLandscape(element, filename = 'certificate.pdf') {
  if (!element) return
  const canvas = await capture(element, 3)
  const pdf = a4('landscape')
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const ratio = Math.min(pageWidth / canvas.width, pageHeight / canvas.height)
  const w = canvas.width * ratio
  const h = canvas.height * ratio
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', (pageWidth - w) / 2, (pageHeight - h) / 2, w, h, undefined, 'FAST')
  pdf.save(filename)
}
