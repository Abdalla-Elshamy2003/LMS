import { createPortal } from 'react-dom'
import { AcademyDocument } from './AcademyReport'
import { StudentSheet } from './StudentReport'

/**
 * The report as paper, at a fixed A4 width whatever the screen is. It hangs off the body, outside the app, and exists
 * only while a PDF or a printout is being made: lib/pdf.js photographs its pages, and print.css prints it alone.
 */
export default function ReportDocument({ data }) {
  return createPortal(
    <div className="report-document" dir="rtl" aria-hidden="true">
      {data.rows
        ? <AcademyDocument data={data} />
        : <div data-report-page className="report-page w-[780px] bg-white p-8 text-ink-800"><StudentSheet data={data} /></div>}
    </div>,
    document.body,
  )
}
