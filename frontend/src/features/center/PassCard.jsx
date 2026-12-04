import { BadgeCheck, CalendarClock, MapPin, Wallet } from 'lucide-react'
import Pinned from '../../components/board/Pinned'
import { Spinner } from '../../components/ui'
import { useQr } from './CenterCard'
import { Code, Money, Notice } from './centerUi'

/** The student's card as a sheet pinned to the board: who they are, their group, and the QR to show at the door. */
export default function PassCard({ pass, token }) {
  const qr = useQr(token, 420)
  return (
    <Pinned as="section" magnet="blue" className="mt-3">
      <div className="grid sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="p-5 pt-7 sm:p-6 sm:pt-7">
          {!pass.active && <Notice tone="danger" className="mb-4">الكارت ده موقوف — كلّم السنتر.</Notice>}
          <h1 className="font-display text-3xl font-extrabold leading-tight text-ink-900">{pass.studentName}</h1>
          <p className="mt-1 text-sm font-semibold text-ink-600">كود الطالب <Code className="text-base font-bold text-brand-700">{pass.code}</Code></p>
          <dl className="mt-5 grid gap-3 text-sm">
            <Row icon={BadgeCheck} label="المدرس والمادة" value={`${pass.teacherName} · ${pass.subject}`} />
            <Row icon={CalendarClock} label="الحصة" value={`${pass.daysLabel} · ${pass.timeLabel}`} />
            {(pass.room || pass.grade) && <Row icon={MapPin} label="القاعة والسنة" value={[pass.room, pass.grade].filter(Boolean).join(' · ')} />}
            {Number(pass.sessionPrice) > 0 && <Row icon={Wallet} label="سعر الحصة" value={<Money value={pass.sessionPrice} />} />}
          </dl>
        </div>
        <div className="grid place-items-center border-t border-dashed border-ink-300 bg-ink-50 p-5 max-sm:rounded-b-[13px] sm:rounded-e-[13px] sm:border-s sm:border-t-0">
          {qr ? <img src={qr} alt="QR الكارت" width="176" height="176" className="h-44 w-44 rounded-lg" /> : <Spinner />}
          <p className="mt-2 text-center text-sm font-semibold text-ink-700">ورّي الكود ده عند الباب</p>
        </div>
      </div>
    </Pinned>
  )
}

function Row({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon size={18} aria-hidden="true" /></span>
      <div className="min-w-0">
        <dt className="text-xs font-semibold text-ink-600">{label}</dt>
        <dd className="font-semibold text-ink-900">{value}</dd>
      </div>
    </div>
  )
}
