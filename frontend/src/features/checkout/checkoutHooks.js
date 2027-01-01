import { useCallback, useEffect, useRef, useState } from 'react'
import { useResource } from '../../hooks/useResource'
import { EMAIL_RE, PASSWORD_MISMATCH, passwordProblem, phoneProblem } from '../auth/rules'

const pickAvailable = (data) => Boolean(data?.available)

/** Whether new accounts are confirmed by an emailed code (then no password is asked for). Off if the check fails. */
export function useEmailCodeMode() {
  const { data } = useResource('/auth/email-code/status', { select: pickAvailable, initial: false })
  return Boolean(data)
}

/** Copies text to the clipboard and remembers which key was copied for a moment, to confirm it on screen. */
export function useCopy(ms = 1500) {
  const [copied, setCopied] = useState('')
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = useCallback((text, key) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(key)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(''), ms)
    })
  }, [ms])
  return { copied, copy }
}

/** The account exists and the code is used: only the sign-in is left to repeat. */
export const SIGN_IN_FAILED = 'حسابك اتعمل والكود اتفعّل، بس ماقدرناش ندخّلك دلوقتي. دوس تاني وهندخّلك على طول.'

export const EMPTY_ACCOUNT = { fullName: '', email: '', password: '', confirmPassword: '', phone: '', grade: '', code: '' }

/** The first problem with the new-account fields, or '' when they are fine. Passwords are skipped in email-code mode. */
export function accountProblem(form, emailMode) {
  if (!form.fullName.trim()) return 'الاسم الكامل مطلوب'
  if (!EMAIL_RE.test(form.email.trim())) return 'أدخل بريداً إلكترونياً صحيحاً'
  if (!emailMode && passwordProblem(form.password)) return passwordProblem(form.password)
  if (!emailMode && form.password !== form.confirmPassword) return PASSWORD_MISMATCH
  if (!form.phone.trim()) return 'رقم الهاتف مطلوب'
  return phoneProblem(form.phone)
}
