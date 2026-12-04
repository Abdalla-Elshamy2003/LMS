import { useState } from 'react'
import { ArrowLeft, MailCheck, UserRound } from 'lucide-react'
import api from '../lib/api'
import { useAction } from '../hooks/useResource'
import { usePageMeta } from '../lib/seo'
import AuthShell from '../features/auth/AuthShell'
import { FormAlert, SubmitButton, TextField } from '../features/auth/fields'
import { useFocusInvalid } from '../features/auth/authHooks'
import { withFallback } from '../features/auth/rules'

const BACK = { to: '/login', label: 'الرجوع لتسجيل الدخول' }

/**
 * Step one of the reset: ask for the account, get a link sent. The server answers with the same
 * message whether or not the account exists, so this page never reveals who has an account here —
 * which is why there is a single `sent` state rather than a success/not-found branch.
 */
export default function ForgotPassword() {
  usePageMeta({ title: 'نسيت كلمة المرور', path: '/forgot-password', noindex: true })
  const [identifier, setIdentifier] = useState('')
  const [sent, setSent] = useState('')
  const [missing, setMissing] = useState('')
  const [formRef, focusInvalid] = useFocusInvalid()
  const request = useAction(
    (body) => withFallback(api.post('/auth/forgot-password', body), 'تعذّر إرسال الرابط، حاول مرة أخرى'),
    { onSuccess: (data) => setSent(data.message) },
  )

  const submit = (e) => {
    e.preventDefault()
    if (!identifier.trim()) { setMissing('اكتب بريدك الإلكتروني أو اسم المستخدم'); return focusInvalid() }
    setMissing('')
    return request.run({ identifier: identifier.trim() })
  }

  if (sent) {
    return (
      <AuthShell title="تمام، اتبعت" back={BACK} focusKey="sent">
        <div className="mt-6"><FormAlert tone="success" icon={MailCheck} role="status">{sent}</FormAlert></div>
        <p className="mt-4 text-sm leading-7 text-ink-600">الرابط صالح لمدة 30 دقيقة واحدة بس. لو مجاش، بصّ في الـ Spam أو اطلب رابط جديد.</p>
        <button type="button" onClick={() => { setSent(''); setIdentifier('') }} className="btn-soft btn-lg mt-6 w-full">اطلب رابط تاني</button>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="نسيت كلمة المرور؟" back={BACK} focusKey="ask"
      lead="اكتب بريدك الإلكتروني أو اسم المستخدم، وهنبعتلك رابط تختار منه كلمة مرور جديدة.">
      <form ref={formRef} onSubmit={submit} noValidate className="mt-6 space-y-5">
        <FormAlert>{request.error}</FormAlert>
        <TextField label="البريد الإلكتروني أو اسم المستخدم" icon={UserRound} required autoFocus autoComplete="username"
          autoCapitalize="none" spellCheck={false} value={identifier} error={missing || undefined} onChange={(e) => setIdentifier(e.target.value)} />
        <SubmitButton pending={request.pending}>ابعتلي الرابط <ArrowLeft size={18} aria-hidden="true" /></SubmitButton>
      </form>
    </AuthShell>
  )
}
