import { useEffect, useState } from 'react'
import { exportElementToPdf } from '../../lib/pdf'
import { fmtNum } from '../../lib/format'

/**
 * Makes paper out of the report on screen: `mode` ('print' | 'pdf') mounts ReportDocument, then the document is printed
 * or photographed, and goes away again.
 */
export function useReportPaper(filename) {
  const [mode, setMode] = useState(null)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const start = (next) => { setError(''); setMode(next) }

  useEffect(() => {
    if (!mode) return undefined
    let live = true
    const end = () => { if (live) { setMode(null); setProgress('') } }
    if (mode === 'print') {
      document.body.classList.add('printing-report')
      window.addEventListener('afterprint', end)
      const logo = document.querySelector('.report-document img')
      Promise.resolve(logo?.decode()).catch(() => {}).then(() => live && window.print())
    } else {
      const pages = [...document.querySelectorAll('.report-document [data-report-page]')]
      exportElementToPdf(pages, filename, (page, total) => live && total > 1 && setProgress(`صفحة ${fmtNum(page)} من ${fmtNum(total)}`))
        .catch(() => live && setError('الملف ما اتجهزش. جرّب تاني، أو اطبع التقرير واختار حفظ PDF.'))
        .finally(end)
    }
    return () => { live = false; document.body.classList.remove('printing-report'); window.removeEventListener('afterprint', end) }
  }, [mode, filename])

  return { mode, progress, error, print: () => start('print'), download: () => start('pdf') }
}
