import { useRef, useState } from 'react'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'
import { useReaderFocus } from '../../hooks/useReaderFocus'
import { useScanQueue } from '../../hooks/useScanQueue'
import { beep } from './centerUtils'

/**
 * The door desk's state. A code from the camera, a USB barcode reader or the keyboard marks the student present at
 * today's session of their group; the last result stays on screen with undo and "collected / not yet", and the last
 * fifteen scans are kept in a log.
 */
export function useDeskScan() {
  const inputRef = useRef(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('') // about the student on screen, who stays recorded
  const [log, setLog] = useState([])
  const [camera, setCamera] = useState(() => window.matchMedia?.('(pointer: coarse)').matches ?? false)

  // Not in camera mode: on a phone that would keep popping the keyboard over the camera.
  useReaderFocus(inputRef, !camera)

  const { push: send, busy } = useScanQueue(async (code) => {
    setError(''); setActionError('')
    try {
      const { data } = await api.post('/center/scan', { code })
      setResult(data)
      setLog((l) => [{ ...data, key: `${data.attendanceId}-${Date.now()}` }, ...l].slice(0, 15))
      beep(true)
    } catch (e) {
      setResult(null)
      setError(apiErrorMessage(e, 'تعذّر قراءة الكارت، جرّب تاني'))
      beep(false)
    }
  })

  const submit = (e) => {
    e.preventDefault()
    const el = inputRef.current
    const value = el?.value || ''
    if (el) el.value = ''
    send(value)
  }

  const setPaid = async (paid) => {
    setActionError('')
    try {
      const { data } = await api.put(`/center/attendance/${result.attendanceId}/paid`, { paid })
      setResult({ ...result, paid: data.paid })
      setLog((l) => l.map((x) => (x.attendanceId === result.attendanceId ? { ...x, paid: data.paid } : x)))
    } catch (e) { setActionError(apiErrorMessage(e, 'تعذّر الحفظ')) }
  }

  const undo = async () => {
    setActionError('')
    try {
      await api.delete(`/center/attendance/${result.attendanceId}`)
      setLog((l) => l.filter((x) => x.attendanceId !== result.attendanceId))
      setResult(null)
    } catch (e) { setActionError(apiErrorMessage(e, 'تعذّر الإلغاء')) }
  }

  return { inputRef, busy, result, error, actionError, log, camera, setCamera, send, submit, setPaid, undo }
}
