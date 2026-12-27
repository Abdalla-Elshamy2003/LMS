import { useState } from 'react'
import { Download, FileSpreadsheet, X } from 'lucide-react'
import { Spinner } from '../../components/ui'
import { SheetFileError } from '../../lib/sheetFile'
import { Notice } from './centerUi'
import { MAX_SHEET_ROWS, parseStudentSheet } from './studentSheet'
import { num } from './centerUtils'

export const TEMPLATE_URL = '/templates/students-template.xlsx'
const SHOWN_PROBLEMS = 6

function ProblemList({ tone, title, items }) {
  if (!items.length) return null
  const rest = items.length - SHOWN_PROBLEMS
  return (
    <Notice tone={tone}>
      <p>{title}</p>
      <ul className="mt-1 list-disc space-y-0.5 ps-5 font-normal">
        {items.slice(0, SHOWN_PROBLEMS).map((p) => <li key={p}>{p}</li>)}
        {rest > 0 && <li>و{num(rest)} كمان</li>}
      </ul>
    </Notice>
  )
}

/** Picks a student sheet (.xlsx / .csv), reads it in the browser and hands the parsed rows up. */
export default function StudentSheetImport({ sheet, onChange }) {
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setReading(true)
    setError('')
    try {
      onChange({ fileName: file.name, ...(await parseStudentSheet(file)) })
    } catch (err) {
      onChange(null)
      setError(err instanceof SheetFileError ? err.message : 'معرفناش نقرا الملف ده. اتأكد إنه ملف إكسيل xlsx سليم.')
    } finally {
      setReading(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {sheet ? (
          <span className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-ink-50 ps-4 pe-1 text-sm font-semibold text-ink-800">
            <FileSpreadsheet size={17} aria-hidden="true" className="text-emerald-600" />
            <bdi>{sheet.fileName}</bdi>
            <button type="button" onClick={() => onChange(null)} aria-label="شيل الملف والرجوع للكتابة"
              className="grid h-9 w-9 place-items-center rounded-full text-ink-500 hover:bg-white hover:text-rose-600">
              <X size={16} aria-hidden="true" />
            </button>
          </span>
        ) : (
          <label className={`btn-outline cursor-pointer focus-within:ring-2 focus-within:ring-brand-400 ${reading ? 'pointer-events-none opacity-70' : ''}`}>
            {reading ? <Spinner className="h-4 w-4" /> : <FileSpreadsheet size={17} aria-hidden="true" />}
            ارفع ملف إكسيل
            <input type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              className="sr-only" onChange={pick} disabled={reading} />
          </label>
        )}
        <a href={TEMPLATE_URL} download className="btn-ghost">
          <Download size={16} aria-hidden="true" /> نزّل ملف النموذج
        </a>
      </div>
      {!sheet && <p className="field-hint">أعمدة الملف: الاسم، موبايل الطالب، موبايل ولي الأمر. الاسم بس هو الإجباري، وأقصى عدد {num(MAX_SHEET_ROWS)} طالب.</p>}
      {error && <Notice tone="danger">{error}</Notice>}
      {sheet && (
        <>
          <ProblemList tone="danger" title="لازم تصلّح دول في الملف وترفعه تاني:" items={sheet.errors} />
          <ProblemList tone="warning" title="راجع دول (هيتضافوا عادي):" items={sheet.warnings} />
        </>
      )}
    </div>
  )
}
