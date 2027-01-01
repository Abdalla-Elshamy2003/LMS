import { RotateCw } from 'lucide-react'
import BrandLogo from '../../components/Brand'
import Pinned from '../../components/board/Pinned'
import { Spinner, Tag } from '../../components/ui'

/**
 * The frame of every "a QR code was scanned" screen (attendance, gate, student card, certificate):
 * the board, the logo, and one pinned sheet carrying the result. Built for a phone held in one hand.
 */
export default function ScanShell({ magnet = 'blue', children, footer }) {
  return (
    <div className="board flex min-h-screen flex-col items-center justify-center px-4 py-10 text-ink-900" dir="rtl">
      <BrandLogo className="mb-8" />
      <Pinned as="main" magnet={magnet} className="w-full max-w-md p-6 text-center sm:p-8" aria-live="polite">
        {children}
        {footer && <div className="mt-6 flex flex-wrap justify-center gap-2">{footer}</div>}
      </Pinned>
    </div>
  )
}

export function ScanPending({ label }) {
  return <div className="flex flex-col items-center gap-4 py-10" role="status"><Spinner className="h-8 w-8" /><p className="text-sm text-ink-600">{label}</p></div>
}

const TONES = {
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-800',
  danger: 'bg-rose-50 text-rose-700',
  neutral: 'bg-ink-100 text-ink-600',
}

/** The verdict of a scan: an icon in the state colour, the verdict as the page heading, and one line of detail. */
export function ScanOutcome({ icon: Icon, tone = 'neutral', title, message, onRetry, children }) {
  return (
    <>
      <span className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${TONES[tone] || TONES.neutral}`}><Icon size={32} aria-hidden="true" /></span>
      <h1 className="mt-4 text-2xl font-extrabold leading-snug text-ink-900">{title}</h1>
      {message && <p className="mt-2 text-sm leading-relaxed text-ink-600">{message}</p>}
      {children}
      {onRetry && <button type="button" className="btn-soft mt-5" onClick={onRetry}><RotateCw size={16} aria-hidden="true" /> إعادة المحاولة</button>}
    </>
  )
}

/** Label/value facts about the scanned person or document. Rows without a value are left out. */
export function DetailList({ rows, className = '' }) {
  return (
    <dl className={`divide-y divide-ink-200 rounded-xl border border-ink-200 bg-ink-50 px-4 text-start ${className}`}>
      {rows.filter(([, value]) => value != null && value !== '').map(([label, value, ltr]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
          <dt className="shrink-0 text-ink-600">{label}</dt>
          <dd className="min-w-0 break-words text-end font-semibold text-ink-900">{ltr ? <bdi dir="ltr" className="font-mono">{value}</bdi> : value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** The courses a scanned student is enrolled in. */
export function EnrolledCourses({ courses, title = 'الكورسات المسجَّل بها' }) {
  if (!courses?.length) return null
  return (
    <section className="mt-3 rounded-xl border border-ink-200 bg-ink-50 p-4 text-start">
      <h2 className="font-sans text-xs font-bold text-ink-600">{title}</h2>
      <ul className="mt-2 space-y-2">
        {courses.map((c, i) => (
          <li key={i} className="text-sm">
            <span className="font-semibold text-ink-900">{c.title}</span>
            {c.unpaid && <Tag tone="warning" className="ms-2">لسه ما دفعش</Tag>}
            {c.year && <span className="block text-xs text-ink-600">{c.year}</span>}
            {c.schedule && <span className="block text-xs text-ink-600">المواعيد: {c.schedule}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}
