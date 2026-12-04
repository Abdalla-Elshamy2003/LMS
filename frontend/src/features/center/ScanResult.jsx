import { motion } from 'framer-motion'
import { ScanLine, Undo2, Wallet, XCircle } from 'lucide-react'
import { GhostCell } from '../../components/board/Pinned'
import { fadeUp } from '../../components/ui'
import { Code, Money, Notice } from './centerUi'
import { FeeControls, outcomeOf } from './scanOutcome'
import { fmtClock, num } from './centerUtils'

/**
 * What the desk sees after a scan: waiting for a card, the student who was recorded, or why the card was refused.
 * No exit animations: at a busy door the next student's result must replace the last one at once.
 */
export default function ScanResult({ result, error, onPaid, onUndo }) {
  if (error) return <ScanFailure key={`err-${error}`} message={error} />
  if (result) return <ScanSuccess key={result.attendanceId} result={result} onPaid={onPaid} onUndo={onUndo} />
  return (
    <GhostCell className="min-h-[16rem] sm:p-8">
      <div role="status">
        <ScanLine size={36} className="mx-auto text-brand-600" aria-hidden="true" />
        <p className="mt-3 font-display text-xl font-bold text-ink-900">مستني أول كارت</p>
        <p className="mt-1 text-sm text-ink-600">بيانات الطالب ومجموعته وسعر الحصة هيظهروا هنا.</p>
      </div>
    </GhostCell>
  )
}

function ScanFailure({ message }) {
  return (
    <motion.div role="alert" variants={fadeUp} initial="hidden" animate="show"
      className="card flex items-center gap-4 border-2 border-rose-300 bg-rose-50 p-5 sm:p-6">
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-rose-600 text-white"><XCircle size={30} aria-hidden="true" /></span>
      <div className="min-w-0">
        <p className="font-display text-2xl font-extrabold text-rose-800">مش متسجل</p>
        <p className="mt-1 text-sm font-semibold text-ink-800">{message}</p>
      </div>
    </motion.div>
  )
}

function ScanSuccess({ result, onPaid, onUndo }) {
  const s = result.student
  const fresh = result.outcome === 'RECORDED'
  const { label, icon: Icon, frame, band, seal, text } = outcomeOf(result)
  return (
    <motion.div role="status" variants={fadeUp} initial="hidden" animate="show" className={`card overflow-hidden border-2 ${frame}`}>
      <div className={`flex items-center gap-4 p-4 sm:p-5 ${band}`}>
        <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-white ${seal}`}><Icon size={30} aria-hidden="true" /></span>
        <div className="min-w-0">
          <p className={`text-sm font-bold ${text}`}>{label} · الساعة {fmtClock(result.at)}</p>
          <p className="truncate font-display text-2xl font-extrabold leading-tight text-ink-900 sm:text-3xl">{s.name}</p>
          <p className="text-sm text-ink-600">كود <Code className="font-bold text-ink-900">{s.code}</Code></p>
        </div>
      </div>

      <dl className="grid gap-x-6 gap-y-3 p-4 sm:grid-cols-2 sm:p-5">
        <Detail label="المدرس والمادة" value={`${s.teacherName} · ${s.subject}`} />
        <Detail label="المجموعة" value={`${s.daysLabel} · ${s.timeLabel}`} />
        <Detail label="حضور المجموعة النهارده" value={`${num(result.presentNow)} من ${num(result.groupSize)}`} />
        {s.room && <Detail label="القاعة" value={s.room} />}
      </dl>

      {(result.warning || Number(result.owedBefore) > 0) && (
        <div className="space-y-2 px-4 pb-4 sm:px-5">
          {result.warning && <Notice tone="warning">{result.warning}</Notice>}
          {Number(result.owedBefore) > 0 && (
            <Notice tone="danger"><Wallet size={15} className="me-1 inline" aria-hidden="true" />عليه <Money value={result.owedBefore} /> من حصص قبل كده</Notice>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-ink-200 p-4">
        <FeeControls result={result} onPaid={onPaid} />
        {fresh && <button type="button" onClick={onUndo} className="btn-ghost ms-auto text-rose-700"><Undo2 size={16} aria-hidden="true" /> إلغاء الحضور</button>}
      </div>
    </motion.div>
  )
}

function Detail({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-ink-600">{label}</dt>
      <dd className="mt-0.5 truncate font-semibold text-ink-900">{value}</dd>
    </div>
  )
}
