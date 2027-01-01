import { useCallback, useEffect, useRef, useState } from 'react'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'
import { qrDataUrl } from '../../lib/qr'
import { studentVerifyUrl } from '../student-verification/studentVerificationApi'

const BATCH = 200 // the server's limit for one request

/**
 * Prints the cards of any number of students. They are fetched a batch at a time, and the sheet exists only from
 * "ready" until the print dialog closes, so the page itself never carries thousands of cards.
 */
export function useCardSheet() {
  const [cards, setCards] = useState(null)
  const [progress, setProgress] = useState(null) // { done, total } while preparing
  const [error, setError] = useState('')
  const run = useRef(0)

  const print = useCallback(async (ids) => {
    const mine = ++run.current
    const live = () => mine === run.current
    setError(''); setProgress({ done: 0, total: ids.length })
    try {
      const ready = []
      for (let i = 0; i < ids.length; i += BATCH) {
        const { data } = await api.post('/gate/students/passes', { studentIds: ids.slice(i, i + BATCH) })
        ready.push(...await Promise.all(data.map(async (pass) => ({ ...pass, qr: await qrDataUrl(studentVerifyUrl(pass.token), { width: 320 }) }))))
        if (!live()) return
        setProgress({ done: ready.length, total: ids.length })
      }
      setCards(ready)
    } catch (e) {
      if (live()) setError(apiErrorMessage(e, 'الكارتات ما اتجهزتش. جرّب تاني.'))
    } finally {
      if (live()) setProgress(null)
    }
  }, [])
  const cancel = useCallback(() => { run.current++; setProgress(null) }, [])

  useEffect(() => {
    if (!cards) return undefined
    let live = true
    const close = () => setCards(null)
    document.body.classList.add('printing-cards')
    window.addEventListener('afterprint', close)
    // Every QR must be decoded first, or the paper comes out with blank squares.
    Promise.all([...document.querySelectorAll('.card-sheet img')].map((img) => img.decode().catch(() => {}))).then(() => live && window.print())
    return () => { live = false; document.body.classList.remove('printing-cards'); window.removeEventListener('afterprint', close) }
  }, [cards])

  return { cards, progress, error, print, cancel }
}
