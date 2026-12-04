import { useCallback, useState } from 'react'
import { Ticket } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { Notice, SubmitButton } from './centerUi'

/** The desk reserves a copy for a student who asked in person, by the code on their card. */
export default function ReserveModal({ book, onClose, onDone }) {
  const [code, setCode] = useState('')
  const save = useAction(useCallback((studentCode) => api.post(`/center/books/${book.id}/reservations`, { studentCode }), [book.id]), { onSuccess: onDone })
  const submit = (e) => { e.preventDefault(); save.run(code.trim()) }
  return (
    <Modal open onClose={onClose} title={`حجز «${book.title}»`} icon={Ticket}
      footer={<SubmitButton form="center-reserve-form" pending={save.pending} className="w-full sm:w-auto"><Ticket size={17} aria-hidden="true" /> احجز</SubmitButton>}>
      <form id="center-reserve-form" onSubmit={submit} className="space-y-4">
        <Field label="كود الطالب (اللي على الكارت)" required>
          {(p) => <input {...p} dir="ltr" autoComplete="off" className="input text-center font-mono text-lg tracking-widest" value={code} onChange={(e) => setCode(e.target.value)} placeholder="1001" />}
        </Field>
        {save.error && <Notice tone="danger">{save.error}</Notice>}
      </form>
    </Modal>
  )
}
