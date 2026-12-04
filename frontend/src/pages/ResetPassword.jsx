import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import api from '../lib/api'
import { useAction } from '../hooks/useResource'
import { usePageMeta } from '../lib/seo'
import AuthShell from '../features/auth/AuthShell'
import { FormAlert, PasswordField, SubmitButton } from '../features/auth/fields'
import { useFocusInvalid } from '../features/auth/authHooks'
import { PASSWORD_MISMATCH, passwordProblem, withFallback } from '../features/auth/rules'

const BACK = { to: '/login', label: 'الرجوع لتسجيل الدخول' }

/** Step two: the token from the emailed link plus a new password. */
export default function ResetPassword() {
  usePageMeta({ title: 'كلمة مرور جديدة', path: '/reset-password', noindex: true })
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [done, setDone] = useState('')
  const [invalid, setInvalid] = useState(null)
  const [formRef, focusInvalid] = useFocusInvalid()
  const save = useAction(
    (body) => withFallback(api.post('/auth/reset-password', body), 'تعذّر تغيير كلمة المرور، حاول مرة أخرى'),
    { onSuccess: (data) => setDone(data.message) },
  )
  const errorOf = (field) => (invalid?.field === field ? invalid.message : undefined)

  const submit = (e) => {
    e.preventDefault()
    const weak = passwordProblem(password)
    const problem = weak ? { field: 'password', message: weak } : password !== confirm ? { field: 'confirm', message: PASSWORD_MISMATCH } : null
    setInvalid(problem)
    if (problem) { save.clearError(); return focusInvalid() }
    return save.run({ token, password })
  }

  if (done) {
    return (
      <AuthShell title="تمت العملية" back={BACK} focusKey="done">
        <div className="mt-6"><FormAlert tone="success" icon={CheckCircle2} role="status">{done}</FormAlert></div>
        <Link to="/login" className="btn-primary btn-lg mt-6 w-full">سجّل الدخول دلوقتي <ArrowLeft size={18} aria-hidden="true" /></Link>
      </AuthShell>
    )
  }

  if (!token) {
    return (
      <AuthShell title="الرابط ناقص" back={BACK} lead="افتح الرابط اللي وصلك كامل من الرسالة، أو اطلب رابط جديد.">
        <Link to="/forgot-password" className="btn-primary btn-lg mt-6 w-full">اطلب رابط جديد <ArrowLeft size={18} aria-hidden="true" /></Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="اختار كلمة مرور جديدة" back={BACK} focusKey="form"
      lead="اختار كلمة مرور قوية من 10 أحرف على الأقل وتحتوي على حروف وأرقام.">
      <form ref={formRef} onSubmit={submit} noValidate className="mt-6 space-y-5">
        <FormAlert>{save.error}</FormAlert>
        <PasswordField label="كلمة المرور الجديدة" required autoFocus autoComplete="new-password" value={password}
          error={errorOf('password')} onChange={(e) => setPassword(e.target.value)} />
        <PasswordField label="تأكيد كلمة المرور" required autoComplete="new-password" value={confirm}
          error={errorOf('confirm')} onChange={(e) => setConfirm(e.target.value)} />
        <SubmitButton pending={save.pending}>احفظ كلمة المرور <ArrowLeft size={18} aria-hidden="true" /></SubmitButton>
      </form>
    </AuthShell>
  )
}
