import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, UserRound } from 'lucide-react'
import { apiErrorMessage } from '../../lib/apiError'
import { FormAlert, PasswordField, SubmitButton, TextField } from './fields'
import { useFocusInvalid } from './authHooks'

/** Username and password. `onSignIn` signs in and rejects with the request error when the server refuses. */
export default function PasswordSignIn({ onSignIn, pending }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [invalid, setInvalid] = useState(null)
  const [formRef, focusInvalid] = useFocusInvalid()
  const errorOf = (field) => (invalid?.field === field ? invalid.message : undefined)

  const submit = async (e) => {
    e.preventDefault()
    const missing = !username.trim() ? { field: 'username', message: 'اكتب اسم المستخدم أو البريد الإلكتروني' }
      : !password ? { field: 'password', message: 'اكتب كلمة المرور' } : null
    setInvalid(missing); setError('')
    if (missing) return focusInvalid()
    try {
      await onSignIn(username.trim(), password)
    } catch (err) {
      setError(apiErrorMessage(err, 'تعذّر تسجيل الدخول. راجع اسم المستخدم وكلمة المرور.'))
    }
    return undefined
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="mt-6 space-y-5">
      <FormAlert>{error}</FormAlert>
      <TextField label="اسم المستخدم أو البريد الإلكتروني" icon={UserRound} required autoFocus autoComplete="username"
        autoCapitalize="none" spellCheck={false} value={username} error={errorOf('username')} onChange={(e) => setUsername(e.target.value)} />
      <div>
        <PasswordField label="كلمة المرور" required autoComplete="current-password" value={password} error={errorOf('password')}
          onChange={(e) => setPassword(e.target.value)} />
        <Link to="/forgot-password" className="mt-1 inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-700 hover:text-brand-900">نسيت كلمة المرور؟</Link>
      </div>
      <SubmitButton pending={pending}>دخول المنصة <ArrowLeft size={18} aria-hidden="true" /></SubmitButton>
    </form>
  )
}
