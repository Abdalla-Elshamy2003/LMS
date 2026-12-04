import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Undo2 } from 'lucide-react'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'
import { Spinner } from '../../components/ui'
import { Money, Notice } from './centerUi'
import { FeeControls, outcomeOf } from './scanOutcome'
import { beep, fmtClock } from './centerUtils'

/** The center scanned this card with a phone camera: record the attendance right away, with undo and the fee. */
export default function PassDeskScan({ token, onRecorded }) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const done = useRef(false)
  useEffect(() => {
    if (done.current) return
    done.current = true
    api.post('/center/scan', { code: token })
      .then((r) => { setResult(r.data); beep(true); onRecorded() })
      .catch((e) => { setError(apiErrorMessage(e, 'تعذّر تسجيل الحضور')); beep(false) })
  }, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  const setPaid = async (paid) => {
    try { const { data } = await api.put(`/center/attendance/${result.attendanceId}/paid`, { paid }); setResult({ ...result, paid: data.paid }) }
    catch (e) { setError(apiErrorMessage(e, 'تعذّر الحفظ')) }
  }
  const undo = async () => {
    try { await api.delete(`/center/attendance/${result.attendanceId}`); setResult({ ...result, outcome: 'UNDONE' }); onRecorded() }
    catch (e) { setError(apiErrorMessage(e, 'تعذّر الإلغاء')) }
  }

  if (error) return <Notice tone="danger">{error}</Notice>
  if (!result) return <div role="status" className="card flex items-center gap-3 p-5 text-sm font-semibold text-ink-800"><Spinner className="h-5 w-5" /> بيتسجل الحضور…</div>
  if (result.outcome === 'UNDONE') return <Notice tone="info">اتلغى الحضور.</Notice>

  const fresh = result.outcome === 'RECORDED'
  const { label, icon: Icon, frame, band, seal, text } = outcomeOf(result)
  return (
    <section role="status" className={`card overflow-hidden border-2 ${frame}`}>
      <div className={`flex items-center gap-3 p-4 ${band}`}>
        <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-white ${seal}`}><Icon size={26} aria-hidden="true" /></span>
        <p className={`font-display text-xl font-extrabold ${text}`}>{label} · الساعة {fmtClock(result.at)}</p>
      </div>
      {(result.warning || Number(result.owedBefore) > 0) && (
        <div className="space-y-2 px-4 pt-4">
          {result.warning && <Notice tone="warning">{result.warning}</Notice>}
          {Number(result.owedBefore) > 0 && <Notice tone="danger">عليه <Money value={result.owedBefore} /> من حصص قبل كده</Notice>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 p-4">
        {Number(result.amount) > 0 && <FeeControls result={result} onPaid={setPaid} />}
        {fresh && <button type="button" onClick={undo} className="btn-ghost text-rose-700"><Undo2 size={16} aria-hidden="true" /> إلغاء</button>}
        <Link to="/app/center/scan" className="btn-soft ms-auto">شاشة المسح</Link>
      </div>
    </section>
  )
}
