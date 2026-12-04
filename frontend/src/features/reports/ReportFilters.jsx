import { Download, FileText, Printer } from 'lucide-react'
import { Field, Spinner } from '../../components/ui'
import { TERMS } from './reports.config'

/**
 * Period and scope of the report, then the actions on the result. Presentational: the page owns the
 * values and decides which controls a role sees.
 */
export default function ReportFilters({ filters, onChange, staff, isParent, courses, students, busy, hasData, exporting, error, onLoad, onPrint, onDownload }) {
  const { scope, range, month, courseId, studentId } = filters
  const pickStudent = (staff && scope === 'student') || isParent
  const set = (key) => (e) => onChange(key, e.target.value)

  return (
    <form className="card space-y-4 p-5 sm:p-6 print:hidden" onSubmit={(e) => { e.preventDefault(); onLoad() }}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {staff && (
          <Field label="نطاق التقرير">
            {(p) => (
              <select {...p} className="input" value={scope} onChange={set('scope')}>
                <option value="academy">كل الطلاب</option>
                <option value="student">طالب واحد</option>
              </select>
            )}
          </Field>
        )}
        <Field label="الفترة">
          {(p) => (
            <select {...p} className="input" value={range} onChange={set('range')}>
              {TERMS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
          )}
        </Field>
        {range === 'month' && (
          <Field label="الشهر">{(p) => <input {...p} type="month" className="input" value={month} onChange={set('month')} />}</Field>
        )}
        {staff && scope === 'academy' && (
          <Field label="الكورس (اختياري)">
            {(p) => (
              <select {...p} className="input" value={courseId} onChange={set('courseId')}>
                <option value="">كل الكورسات</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            )}
          </Field>
        )}
        {pickStudent && (
          <Field label={isParent ? 'الابن/الابنة' : 'الطالب'}>
            {(p) => (
              <select {...p} className="input" value={studentId} onChange={set('studentId')}>
                <option value="">{isParent ? 'اختر الابن' : 'اختر الطالب'}</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.fullName}{s.code ? ` — ${s.code}` : ''}</option>)}
              </select>
            )}
          </Field>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy || (pickStudent ? !studentId : false)} className="btn-primary">
          {busy ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <FileText size={16} aria-hidden="true" />}اعرض التقرير
        </button>
        {hasData && (
          <>
            <button type="button" onClick={onPrint} className="btn-ghost"><Printer size={16} aria-hidden="true" />طباعة</button>
            <button type="button" onClick={onDownload} disabled={exporting} className="btn-ghost">
              {exporting ? <Spinner className="h-4 w-4" /> : <Download size={16} aria-hidden="true" />}تحميل PDF
            </button>
          </>
        )}
      </div>
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{error}</p>}
    </form>
  )
}
