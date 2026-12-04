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
  const imgData = canvas.toDataURL('image/png')

  const pdf = a4('portrait')
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const imgHeight = (canvas.height * pageWidth) / canvas.width

  let heightLeft = imgHeight
  let position = 0
  pdf.addImage(imgData, 'PNG', 0, position, pageWidth, imgHeight)
  heightLeft -= pageHeight

  while (heightLeft > 0) {
    position = heightLeft - imgHeight
    pdf.addPage()
    pdf.addImage(imgData, 'PNG', 0, position, pageWidth, imgHeight)
    heightLeft -= pageHeight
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
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', (pageWidth - w) / 2, (pageHeight - h) / 2, w, h)
  pdf.save(filename)
}
