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
 * Exports DOM elements to one portrait A4 PDF and triggers a download: each starts on a new page, and one taller than a
 * page runs over several. A long document must come as several elements, because a browser cannot paint a picture much
 * taller than 60,000 px. Size them like a page (see `.pdf-page` in the report components).
 */
export async function exportElementToPdf(target, filename = 'report.pdf', onPage) {
  const elements = [target].flat().filter(Boolean)
  if (!elements.length) return
  const pdf = a4('portrait')
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  let pages = 0
  for (const [i, element] of elements.entries()) {
    onPage?.(i + 1, elements.length)
    const canvas = await capture(element, elements.length > 5 ? 1.5 : 2) // a long report stays light enough to send
    // Cut the picture into one slice per page and store each slice as a JPEG: the whole PNG on every page made a
    // one-page report ~18 MB, far too big to send to a parent.
    const slicePx = Math.floor((pageHeight * canvas.width) / pageWidth)
    for (let top = 0; top < canvas.height; top += slicePx, pages++) {
      const h = Math.min(slicePx, canvas.height - top)
      const slice = document.createElement('canvas')
      slice.width = canvas.width; slice.height = h
      const ctx = slice.getContext('2d')
      ctx.fillStyle = colors.board.DEFAULT; ctx.fillRect(0, 0, slice.width, h)
      ctx.drawImage(canvas, 0, top, canvas.width, h, 0, 0, canvas.width, h)
      if (pages > 0) pdf.addPage()
      pdf.addImage(slice.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, pageWidth, (h * pageWidth) / canvas.width, undefined, 'FAST')
    }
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
