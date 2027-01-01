import { useState } from 'react'
import { GraduationCap, KeyRound } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { SCHOOL_YEARS } from '../../lib/format'
import { distinctYears } from '../../lib/schoolYears'
import { Field, Modal, Spinner } from '../../components/ui'

const Busy = () => <Spinner className="h-5 w-5 border-white/40 border-t-white" />

/** Enter the subscription code the teacher sent after confirming the transfer. */
export function CodeModal({ course, onClose, onDone }) {
  const [code, setCode] = useState('')
  const [missing, setMissing] = useState(false)
  const redeem = useAction(async () => {
    const { data } = await api.post('/courses/redeem-code', { code: code.trim() })
    await onDone(data)
  })
  const submit = (e) => {
    e.preventDefault()
    if (!code.trim()) { setMissing(true); return }
    setMissing(false); redeem.run()
  }
  return (
    <Modal open onClose={onClose} icon={KeyRound} title={`تفعيل كود — ${course.title}`}
      footer={<button type="submit" form="redeem-code-form" disabled={redeem.pending} className="btn-primary">{redeem.pending ? <Busy /> : course.plan ? 'فعّل الاشتراك' : 'فعّل الكورس'}</button>}>
      <form id="redeem-code-form" onSubmit={submit} className="space-y-4">
        <Field label="كود الاشتراك" hint="اكتب الكود اللي المدرس بعتهولك بعد ما أكّد التحويل."
          error={missing ? 'اكتب الكود اللي استلمته من المدرس' : redeem.error}>
          {(p) => <input {...p} dir="ltr" autoFocus autoComplete="off" className="input text-center font-mono tracking-widest" value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX" />}
        </Field>
      </form>
    </Modal>
  )
}

/** Pick the school year the catalogue is filtered by. */
export function YearModal({ current, years, onClose, onSaved }) {
  const options = distinctYears([current, ...(years || []), ...SCHOOL_YEARS])
  const [grade, setGrade] = useState(current || '')
  const [missing, setMissing] = useState(false)
  const save = useAction(async () => { await api.put('/me/catalog/grade', { grade }); await onSaved() })
  const submit = (e) => {
    e.preventDefault()
    if (!grade) { setMissing(true); return }
    setMissing(false); save.run()
  }
  return (
    <Modal open onClose={onClose} icon={GraduationCap} title="سنتك الدراسية"
      footer={<button type="submit" form="catalog-year-form" disabled={save.pending} className="btn-primary">{save.pending ? <Busy /> : 'حفظ'}</button>}>
      <form id="catalog-year-form" onSubmit={submit} className="space-y-4">
        <Field label="السنة الدراسية" error={missing ? 'اختار سنتك' : save.error}
          hint="بنعرضلك كورسات سنتك بس، والكورسات اللي إنت مشترك فيها بتفضل معاك. السنة بتتغيّر عند كل مدرسينك.">
          {(p) => (
            <select {...p} className="input" value={grade} onChange={(e) => setGrade(e.target.value)}>
              <option value="">— اختار —</option>
              {options.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          )}
        </Field>
      </form>
    </Modal>
  )
}
