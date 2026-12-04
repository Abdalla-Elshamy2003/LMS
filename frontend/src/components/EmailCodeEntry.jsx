import { useEffect, useState } from 'react'
import { ArrowLeft, Mail } from 'lucide-react'
import api from '../lib/api'
import { apiErrorMessage } from '../lib/apiError'
import { FormAlert, SubmitButton, TextField } from '../features/auth/fields'
import { useFocusInvalid } from '../features/auth/authHooks'
import { EMAIL_RE } from '../features/auth/rules'

const CODE_LENGTH = 6
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'
/** Digits only, whichever keyboard typed them. */
const cleanCode = (value) => value.replace(/[٠-٩]/g, (d) => ARABIC_DIGITS.indexOf(d)).replace(/\D/g, '').slice(0, CODE_LENGTH)
const LINK = 'min-h-[44px] rounded-lg px-1 text-sm font-semibold transition'

/** The code stays in this form; only the server-issued session/proof is passed to the caller. */
export default function EmailCodeEntry({ fixedEmail, purpose = 'LOGIN', onVerified, onBusyChange, onCancel }) {
  const [email, setEmail] = useState(fixedEmail || '')
  const [challenge, setChallenge] = useState(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [invalid, setInvalid] = useState(null)
  const [retryAt, setRetryAt] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [formRef, focusInvalid] = useFocusInvalid()

  // The resend countdown only runs while a code is out.
  useEffect(() => {
    if (!challenge) return undefined
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [challenge])

  const wait = Math.max(0, Math.ceil((retryAt - now) / 1000))
  const progress = (value) => { setBusy(value); onBusyChange?.(value) }
  const fail = (field, message) => { setInvalid({ field, message }); setError(''); focusInvalid() }
  const errorOf = (field) => (invalid?.field === field ? invalid.message : undefined)

  const send = async () => {
    if (!EMAIL_RE.test(email.trim())) return fail('email', 'اكتب الإيميل الصحيح اللي هيوصلك عليه الكود')
    progress(true); setError(''); setInvalid(null)
    try {
      const { data } = await api.post('/auth/email-code/request', { email: email.trim(), purpose })
      setChallenge(data); setCode('')
      setRetryAt(Date.now() + data.retryAfterSeconds * 1000); setNow(Date.now())
    } catch (e) { setError(apiErrorMessage(e, 'تعذّر إرسال الكود، حاول مرة أخرى')) }
    finally { progress(false) }
    return undefined
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!challenge) return send()
    if (code.length < CODE_LENGTH) return fail('code', 'اكتب الكود كامل: ٦ أرقام')
    progress(true); setError(''); setInvalid(null)
    try {
      const { data } = await api.post('/auth/email-code/verify', { email: email.trim(), purpose, challengeId: challenge.challengeId, code })
      await onVerified(data)
    } catch (e) { setError(apiErrorMessage(e, 'تعذّر التحقق من الكود')) }
    finally { progress(false) }
    return undefined
  }

  const changeEmail = () => { setChallenge(null); setCode(''); setError(''); setInvalid(null) }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="mt-6 space-y-5">
      <FormAlert>{error}</FormAlert>

      {fixedEmail ? (
        <p className="rounded-2xl bg-brand-50 p-4 text-sm leading-7 text-brand-900">كود الدخول هيوصلك على <bdi dir="ltr" className="break-all font-bold">{fixedEmail}</bdi></p>
      ) : (
        <TextField label="البريد الإلكتروني للطالب" icon={Mail} ltr required type="email" inputMode="email" autoComplete="email" autoFocus
          spellCheck={false} placeholder="you@gmail.com" value={email} disabled={busy || !!challenge} error={errorOf('email')}
          onChange={(e) => setEmail(e.target.value)} />
      )}

      {challenge && (
        <>
          <p role="status" className="text-sm leading-7 text-ink-600">{challenge.message}. الكود صالح لمدة ١٠ دقائق.</p>
          <TextField label="كود الدخول من الإيميل" required inputMode="numeric" autoComplete="one-time-code" maxLength={CODE_LENGTH}
            placeholder="000000" dir="ltr" inputClassName="text-center font-display text-2xl font-extrabold tracking-[0.3em]"
            value={code} error={errorOf('code')} onChange={(e) => setCode(cleanCode(e.target.value))} />
        </>
      )}

      <SubmitButton pending={busy}>{challenge ? 'تأكيد الكود والدخول' : 'ابعت كود الدخول'} <ArrowLeft size={18} aria-hidden="true" /></SubmitButton>

      {challenge && (
        <div className="flex flex-wrap justify-between gap-x-3">
          <button type="button" disabled={busy || wait > 0} onClick={send} className={`${LINK} text-brand-700 hover:text-brand-900 disabled:text-ink-500`}>
            {wait ? `إعادة الإرسال بعد ${wait} ثانية` : 'إعادة إرسال الكود'}
          </button>
          {!fixedEmail && <button type="button" disabled={busy} onClick={changeEmail} className={`${LINK} text-ink-600 hover:text-ink-900`}>تغيير الإيميل</button>}
        </div>
      )}
      {onCancel && <button type="button" disabled={busy} onClick={onCancel} className="btn-ghost w-full">رجوع لبيانات الحساب</button>}
    </form>
  )
}
