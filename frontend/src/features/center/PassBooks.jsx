import { useState } from 'react'
import { CalendarClock, CheckCircle2, Copy, Ticket } from 'lucide-react'
import { publicApi } from '../../lib/api'
import { EmptyState, Spinner, Tag } from '../../components/ui'
import BookCover from './BookCover'
import { ActionNotice, Code, IconButton, Money } from './centerUi'
import { useConfirm } from '../_shared/useConfirm'
import { useDeskAction } from './useDeskAction'
import { fmtDay } from './centerUtils'

const HOLD = {
  DELIVERED: { box: 'bg-emerald-50 text-emerald-800', label: 'استلمته' },
  RESERVED: { box: 'bg-amber-50 text-amber-800', label: 'محجوزلك — كود الحجز' },
}

/** The books a student can reserve from their card's page. A reservation gives a code to show at the desk. */
export default function PassBooks({ pass, token, reload }) {
  const desk = useDeskAction(reload)
  const [copied, setCopied] = useState('')
  const reserve = (b) => desk.run({ key: b.id, call: () => publicApi.post(`/center-pass/${token}/books/${b.id}/reserve`), fail: 'تعذّر الحجز' })
  const [ask, dialog] = useConfirm()
  const cancel = (b) => ask({ title: `تلغي حجز «${b.title}»؟`, label: 'الغي الحجز',
    onConfirm: () => desk.run({ key: b.id, call: () => publicApi.post(`/center-pass/${token}/reservations/${b.myCode}/cancel`), fail: 'تعذّر الإلغاء' }) })
  const copy = (code) => navigator.clipboard?.writeText(code).then(() => { setCopied(code); setTimeout(() => setCopied(''), 1500) })

  return (
    <section aria-labelledby="pass-books">
      {dialog}
      <h2 id="pass-books" className="section-title">الكتب والملازم</h2>
      <p className="mt-0.5 text-sm text-ink-600">احجز نسختك وخد كود الحجز — ورّيه في السنتر وانت بتستلم.</p>
      <ActionNotice notice={desk.notice} className="mt-3" />
      {pass.books.length === 0 ? <div className="card mt-4"><EmptyState compact topic="courses" title="مفيش كتب متاحة دلوقتي." /></div> : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {pass.books.map((b) => {
            const busy = desk.busyKey === b.id
            const hold = b.myCode ? HOLD[b.myStatus] || HOLD.RESERVED : null
            return (
              <li key={b.id} className="card flex flex-col overflow-hidden">
                <BookCover book={b} className="h-32" />
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Money value={b.price} className="font-display text-xl font-extrabold text-ink-900" />
                    {b.released
                      ? <Tag tone="success" icon={CheckCircle2}>متاح</Tag>
                      : <Tag tone="brand" icon={CalendarClock}>ينزل {fmtDay(b.releaseDate, false)}</Tag>}
                  </div>
                  {b.description && <p className="text-sm leading-6 text-ink-600">{b.description}</p>}
                  <div className="mt-auto">
                    {hold ? (
                      <div className={`rounded-2xl p-3 ${hold.box}`}>
                        <p className="flex items-center gap-1.5 text-xs font-bold">
                          {b.myStatus === 'DELIVERED' && <CheckCircle2 size={14} aria-hidden="true" />}{hold.label}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <Code className="text-xl font-bold tracking-widest text-ink-900">{b.myCode}</Code>
                          {b.myStatus === 'RESERVED' && (
                            <span className="flex items-center gap-1">
                              <IconButton label="نسخ الكود" icon={Copy} onClick={() => copy(b.myCode)} />
                              <button type="button" disabled={busy} onClick={() => cancel(b)} className="btn-ghost bg-white px-4 text-rose-700">إلغاء</button>
                            </span>
                          )}
                        </div>
                        <p aria-live="polite" className="text-xs font-bold text-emerald-800">{copied === b.myCode ? 'اتنسخ' : ''}</p>
                      </div>
                    ) : b.soldOut ? (
                      <p className="rounded-2xl bg-ink-50 p-3 text-center text-sm font-semibold text-ink-600">النسخ خلصت</p>
                    ) : (
                      <button type="button" disabled={busy || !pass.active} onClick={() => reserve(b)} className="btn-primary w-full">
                        {busy ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <><Ticket size={17} aria-hidden="true" /> احجز نسختك</>}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
