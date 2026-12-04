import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Save } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import PageHero from '../../components/shell/PageHero'
import { Field, Resource, Section, Skeleton } from '../../components/ui'
import { useCenterProfile } from './centerData'
import { Code, Notice, SubmitButton } from './centerUi'

/** The center's name, phone and address (printed on cards and shown on students' pages) and how fees are collected. */
export default function CenterSettings() {
  const profile = useCenterProfile()
  return (
    <div>
      <PageHero />
      <Resource resource={profile} skeleton={<Skeleton className="h-96 w-full max-w-3xl" />}>
        {(center) => (
          <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
            <SettingsForm center={center} />
            <Section title="الدخول">
              <p className="text-sm text-ink-700">اسم المستخدم: <Code className="font-bold text-ink-900">{center.username || ''}</Code></p>
              <p className="mt-2 text-sm leading-6 text-ink-600">غيّر كلمة المرور من الملف الشخصي. لو نسيتها، الإدارة تقدر تعملك واحدة جديدة.</p>
              <Link to="/app/profile" className="btn-soft mt-4">تغيير كلمة المرور</Link>
            </Section>
          </div>
        )}
      </Resource>
    </div>
  )
}

function SettingsForm({ center }) {
  const [form, setForm] = useState({ name: center.name || '', phone: center.phone || '', address: center.address || '', autoPay: center.autoPay })
  const [saved, setSaved] = useState(false)
  const set = (k) => (e) => { setSaved(false); setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }) }
  const save = useAction(useCallback((body) => api.put('/center/me', body), []), { onSuccess: () => setSaved(true) })
  const submit = (e) => { e.preventDefault(); setSaved(false); save.run(form) }

  return (
    <Section title="بيانات السنتر">
      <form onSubmit={submit} className="space-y-5">
        <Field label="اسم السنتر" required>{(p) => <input {...p} className="input" value={form.name} onChange={set('name')} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="تليفون السنتر">{(p) => <input {...p} dir="ltr" type="tel" inputMode="tel" className="input" value={form.phone} onChange={set('phone')} />}</Field>
          <Field label="العنوان">{(p) => <input {...p} className="input" value={form.address} onChange={set('address')} />}</Field>
        </div>
        <label className="flex items-start gap-3 rounded-2xl border border-ink-200 p-4">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={form.autoPay} onChange={set('autoPay')} />
          <span>
            <b className="block text-sm font-semibold text-ink-900">الفلوس بتتدفع عند الباب</b>
            <span className="text-sm leading-6 text-ink-600">لما الكارت يتمسح، سعر الحصة بيتسجل إنه اتدفع. لو طالب مدفعش، دوس «لسه مدفعش» على شاشة المسح.</span>
          </span>
        </label>
        {save.error && <Notice tone="danger">{save.error}</Notice>}
        {saved && <Notice tone="success">اتحفظت الإعدادات</Notice>}
        <SubmitButton pending={save.pending} className="w-full sm:w-auto"><Save size={17} aria-hidden="true" /> حفظ</SubmitButton>
      </form>
    </Section>
  )
}
