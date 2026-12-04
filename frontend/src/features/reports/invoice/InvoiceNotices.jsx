import { Link } from 'react-router-dom'
import { BookOpen, CheckCircle2 } from 'lucide-react'
import { fmtDay } from '../../../lib/subscriptions'

export function Paid({ inv }) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-emerald-50 p-5">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-emerald-700"><CheckCircle2 size={26} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <p className="font-extrabold text-emerald-900">تم الدفع — شكراً!</p>
        <p className="text-xs leading-6 text-emerald-800">
          {inv.periodEndsAt ? <>اشتراكك شغال لحد <b>{fmtDay(inv.periodEndsAt)}</b>، وكل الكورسات اللي هتنزل لحد اليوم ده هتتفتحلك لوحدها.</> : 'الاشتراك اتسجّل على حسابك.'}
        </p>
      </div>
      <Link to="/app/courses" className="btn-primary print:hidden"><BookOpen size={16} aria-hidden="true" />افتح كورساتك</Link>
    </div>
  )
}

export function Closed({ icon: Icon, title, hint, children }) {
  return (
    <div className="rounded-2xl bg-ink-50 p-5 text-center">
      <Icon size={28} className="mx-auto text-ink-500" aria-hidden="true" />
      <p className="mt-2 font-extrabold text-ink-800">{title}</p>
      <p className="mt-1 text-xs text-ink-600">{hint}</p>
      {children}
    </div>
  )
}

export function Step({ icon: Icon, n, title }) {
  return (
    <li className="flex items-start gap-3 rounded-2xl border border-ink-200 p-3.5">
      <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
        <Icon size={18} aria-hidden="true" />
        <span className="absolute -end-1.5 -top-1.5 grid h-[18px] w-[18px] place-items-center rounded-full bg-brand-600 text-[11px] font-black text-white">{n}</span>
      </span>
      <p className="text-xs font-bold leading-6 text-ink-700">{title}</p>
    </li>
  )
}
