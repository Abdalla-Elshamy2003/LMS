import { useState } from 'react'
import { PackageCheck } from 'lucide-react'
import { Field, Section } from '../../components/ui'
import { SubmitButton } from './centerUi'

/** The desk's fastest job on this screen: a student shows the reservation code, the book is handed over. */
export default function DeliverBox({ onDeliver, pending }) {
  const [code, setCode] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    if (!code.trim()) return
    if (await onDeliver(code)) setCode('')
  }
  return (
    <Section title="تسليم كتاب بكود الحجز">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <Field label="كود الحجز" className="min-w-0 flex-1 basis-56 sm:max-w-xs">
          {(p) => <input {...p} dir="ltr" autoComplete="off" className="input text-center font-mono text-lg tracking-widest" placeholder="BK-XXXXXX" value={code} onChange={(e) => setCode(e.target.value)} />}
        </Field>
        <SubmitButton pending={pending} className="w-full sm:w-auto"><PackageCheck size={18} aria-hidden="true" /> سلّم الكتاب</SubmitButton>
      </form>
      <p className="field-hint">الطالب بيوريك الكود من صفحة الكارت بتاعه.</p>
    </Section>
  )
}
