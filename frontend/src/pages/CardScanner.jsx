import { useRef, useState } from 'react'
import api from '../lib/api'
import { fmtNum } from '../lib/format'
import { useReaderFocus } from '../hooks/useReaderFocus'
import { useScanQueue } from '../hooks/useScanQueue'
import { apiErrorMessage } from '../lib/apiError'
import ScanHistory from '../features/cards/ScanHistory'
import ScanResult from '../features/cards/ScanResult'
import PageHero from '../components/shell/PageHero'

/**
 * Door station for physical PVC cards.
 *
 * A USB barcode reader or a 125kHz/13.56MHz RFID reader is a keyboard: it "types" the code on the
 * card and presses Enter. So there is no camera and no scanner SDK here — just one input that
 * keeps the focus no matter what, and a submit on Enter. That also means the page works with any
 * reader the academy already owns, and can be operated with the mouse unplugged.
 *
 * The reader may send the code faster than React can re-render, so the value is read from the DOM
 * node on submit rather than from state. For the same reason the scan request is written by hand
 * here (not through `useAction`): its timing and focus handling are the station's contract.
 */
export default function CardScanner() {
  const inputRef = useRef(null)
  const [picking, setPicking] = useState(false)
  const [last, setLast] = useState(null)
  const [error, setError] = useState('')
  const [history, setHistory] = useState([])

  const [pending, setPending] = useState(null)
  // The station is left open all day, so the reader's input takes the focus back whenever nothing else needs it.
  useReaderFocus(inputRef)

  // academyId is only sent after the server asked which of the scanner's teachers to record the attendance with.
  const send = async (code, academyId) => {
    setError('')
    try {
      const { data } = await api.post('/gate/scan', { code, academyId })
      if (data.choices?.length) { setPending({ code, result: data }); setLast(null); return }
      setPending(null)
      setLast(data)
      setHistory((h) => [data, ...h].slice(0, 12))
    } catch (err) {
      setPending(null)
      setLast(null)
      setError(apiErrorMessage(err, 'تعذّر قراءة الكارت، جرّب مرة أخرى'))
    }
  }
  const scans = useScanQueue(send)
  const submit = (e) => {
    e.preventDefault()
    const el = inputRef.current
    scans.push(el?.value)
    if (el) el.value = ''
  }
  const pick = async (academyId) => {
    setPicking(true)
    await send(pending.code, academyId)
    setPicking(false)
    inputRef.current?.focus()
  }

  return (
    <div className="space-y-5">
      <PageHero title="قارئ كارتات الحضور والانصراف"
        description="سيب الصفحة دي مفتوحة على جهاز الاستقبال ومرّر كارت الطالب على القارئ. أول قراءة في اليوم تُسجَّل دخولاً، واللي بعدها تبدّل بين خروج ودخول تلقائياً، من غير ما حد يختار." />

      <form onSubmit={submit} className="card p-5 sm:p-6">
        <label className="label" htmlFor="card-input">كود الكارت</label>
        {/* Visible on purpose: the operator needs to see that the reader is actually producing
            characters when a card is not being recognised. */}
        <input
          id="card-input"
          ref={inputRef}
          autoFocus
          autoComplete="off"
          dir="ltr"
          placeholder="مرّر الكارت على القارئ…"
          aria-describedby="card-input-hint"
          className="input text-center text-lg tracking-widest"
        />
        <p role="status" className="mt-2 text-center text-sm font-semibold text-brand-700">{scans.waiting > 1 ? `فيه ${fmtNum(scans.waiting)} كارتات في الدور` : scans.busy ? 'جارٍ التسجيل…' : ''}</p>
        <p id="card-input-hint" className="mt-3 text-center text-xs text-ink-600">
          القارئ بيكتب الكود ويضغط Enter لوحده. لو عايز تكتبه بإيدك، اكتبه واضغط Enter.
        </p>
      </form>

      <ScanResult error={error} pending={pending} last={last} busy={picking} onPick={pick} />

      <ScanHistory history={history} />
    </div>
  )
}
