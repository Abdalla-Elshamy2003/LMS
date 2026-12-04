import { useEffect, useRef, useState } from 'react'
import api from '../lib/api'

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
  const [busy, setBusy] = useState(false)
  const [last, setLast] = useState(null)
  const [error, setError] = useState('')
  const [history, setHistory] = useState([])

  // The station is meant to be left open all day, so focus is reclaimed whenever anything steals
  // it — a stray click on the page, the window coming back to the front. Without this a scan
  // silently goes nowhere and the operator sees no reason why.
  useEffect(() => {
    const focus = () => inputRef.current?.focus()
    focus()
    const timer = setInterval(focus, 1500)
    window.addEventListener('focus', focus)
    document.addEventListener('click', focus)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', focus)
      document.removeEventListener('click', focus)
    }
  }, [])

  const [pending, setPending] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    const el = inputRef.current
    const code = (el?.value || '').trim()
    if (!code || busy) return
    if (el) el.value = ''
    send(code)
  }

  // academyId is only sent after the server asked which of the scanner's teachers to record the attendance with.
  const send = async (code, academyId) => {
    setBusy(true); setError('')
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
    } finally {
      setBusy(false)
      inputRef.current?.focus()
    }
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
          disabled={busy}
        />
        <p id="card-input-hint" className="mt-3 text-center text-xs text-ink-600">
          القارئ بيكتب الكود ويضغط Enter لوحده. لو عايز تكتبه بإيدك، اكتبه واضغط Enter.
        </p>
      </form>

      <ScanResult error={error} pending={pending} last={last} busy={busy} onPick={(academyId) => send(pending.code, academyId)} />

      <ScanHistory history={history} />
    </div>
  )
}
