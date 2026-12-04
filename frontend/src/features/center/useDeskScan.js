import { useEffect, useRef, useState } from 'react'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'
import { beep } from './centerUtils'

/**
 * The door desk's state. A code from the camera, a USB barcode reader or the keyboard marks the student present at
 * today's session of their group; the last result stays on screen with undo and "collected / not yet", and the last
 * fifteen scans are kept in a log.
 */
export function useDeskScan() {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [log, setLog] = useState([])
  const [camera, setCamera] = useState(() => window.matchMedia?.('(pointer: coarse)').matches ?? false)
  const busyRef = useRef(false)

  // The desk is left open all day: the reader's input takes the focus back whenever nothing else needs it. Not in
  // camera mode — on a phone that would keep popping the keyboard over the camera.
  useEffect(() => {
    if (camera) return undefined
    const focus = () => {
      const active = document.activeElement
      if (active && active !== document.body && active !== inputRef.current && ['INPUT', 'SELECT', 'TEXTAREA'].includes(active.tagName)) return
      inputRef.current?.focus({ preventScroll: true })
    }
    focus()
    const timer = setInterval(focus, 1500)
    return () => clearInterval(timer)
  }, [camera])

  const send = async (raw) => {
    const code = String(raw || '').trim()
    if (!code || busyRef.current) return
    busyRef.current = true; setBusy(true); setError('')
    try {
      const { data } = await api.post('/center/scan', { code })
      setResult(data)
      setLog((l) => [{ ...data, key: `${data.attendanceId}-${Date.now()}` }, ...l].slice(0, 15))
      beep(true)
    } catch (e) {
      setResult(null)
      setError(apiErrorMessage(e, 'تعذّر قراءة الكارت، جرّب تاني'))
      beep(false)
    } finally {
      busyRef.current = false; setBusy(false)
    }
  }

  const submit = (e) => {
    e.preventDefault()
    const el = inputRef.current
    const value = el?.value || ''
    if (el) el.value = ''
    send(value)
  }

  const setPaid = async (paid) => {
    try {
      const { data } = await api.put(`/center/attendance/${result.attendanceId}/paid`, { paid })
      setResult({ ...result, paid: data.paid })
      setLog((l) => l.map((x) => (x.attendanceId === result.attendanceId ? { ...x, paid: data.paid } : x)))
    } catch (e) { setError(apiErrorMessage(e, 'تعذّر الحفظ')) }
  }

  const undo = async () => {
    if (!window.confirm(`إلغاء حضور ${result.student.name}؟`)) return
    try {
      await api.delete(`/center/attendance/${result.attendanceId}`)
      setLog((l) => l.filter((x) => x.attendanceId !== result.attendanceId))
      setResult(null)
    } catch (e) { setError(apiErrorMessage(e, 'تعذّر الإلغاء')) }
  }

  return { inputRef, busy, result, error, log, camera, setCamera, send, submit, setPaid, undo }
}
