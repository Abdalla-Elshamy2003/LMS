import { useCallback, useEffect, useRef, useState } from 'react'
import { useResource } from '../../hooks/useResource'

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

export const EMPTY_ACCOUNT = { fullName: '', email: '', password: '', confirmPassword: '', phone: '', grade: '', code: '' }

/** The first problem with the new-account fields, or '' when they are fine. Passwords are skipped in email-code mode. */
export function accountProblem(form, emailMode) {
  if (!form.fullName.trim()) return 'الاسم الكامل مطلوب'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'أدخل بريداً إلكترونياً صحيحاً'
  if (!emailMode && (form.password.length < 10 || !/[\p{L}]/u.test(form.password) || !/\d/.test(form.password))) return 'كلمة المرور يجب أن تكون 10 أحرف على الأقل وتحتوي على حروف وأرقام'
  if (!emailMode && form.password !== form.confirmPassword) return 'كلمتا المرور غير متطابقتين'
  if (!form.phone.trim()) return 'رقم الهاتف مطلوب'
  return ''
}
