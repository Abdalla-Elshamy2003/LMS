import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../../../lib/api'
import { useAuth } from '../../../lib/auth'
import { useResource } from '../../../hooks/useResource'
import { SCHOOL_YEARS } from '../../../lib/format'
import { distinctYears, sameYear } from '../../../lib/schoolYears'
import { qrDataUrl } from '../../../lib/qr'
import { apiErrorMessage } from '../../../lib/apiError'
import { studentVerifyUrl } from '../../student-verification/studentVerificationApi'
import { useEmailCodeStatus, useFocusInvalid } from '../authHooks'
import { TEACHER_UNAVAILABLE, accountProblem, enrollProblem, priceOf, registerPayload, sortYears } from './registerRules'

const NO_TEACHERS = []
const SIGN_IN_FAILED = 'حسابك اتعمل، بس ماقدرناش ندخّلك عليه دلوقتي. دوس تاني وهندخّلك على طول.'
const listOrEmpty = (data) => data || NO_TEACHERS

/**
 * Signing up with a teacher. From a course on the teacher's page (?academy=…&course=…) the teacher, the subject, the
 * year and the course are already filled in — the year comes from the course, so a "تانية ثانوي" course makes the
 * student "تانية ثانوي". Straight to /register, the student picks the teacher from every published teacher.
 * A free course opens right after signup; a paid one waits on the dashboard with the teacher's payment details.
 */
export function useRegisterForm() {
  const { user, loginWithToken } = useAuth()
  const [params] = useSearchParams()
  const fixedSlug = params.get('academy') || ''
  const linkedCourse = params.get('course')
  const emailCode = useEmailCodeStatus()
  const emailMode = emailCode.ready

  const [slug, setSlug] = useState(fixedSlug)
  const [step, setStep] = useState(1)
  const [verifyingEmail, setVerifyingEmail] = useState(false)
  const [form, setForm] = useState({
    fullName: '', email: '', password: '', confirmPassword: '', phone: '',
    grade: params.get('year') || '', nationalId: '', educationType: 'عادي',
    guardianName: '', guardianPhone: '', courseId: linkedCourse || '',
  })
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(null)
  const [pass, setPass] = useState(null)
  const [qr, setQr] = useState('')
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState(false)
  const [invalid, setInvalid] = useState(null)
  const created = useRef(null)
  const [formRef, focusInvalid] = useFocusInvalid()

  const teachers = useResource(fixedSlug ? null : '/public/academies', { initial: NO_TEACHERS, select: listOrEmpty })
  const academy = useResource(slug ? `/public/academies/${encodeURIComponent(slug)}` : null)
  const teacher = academy.data?.profile ?? null
  const courses = academy.data?.courses || []
  const plans = academy.data?.plans || []

  // A course picked on the teacher's page brings its year with it; one that's gone is simply dropped.
  useEffect(() => {
    if (!academy.data) return
    const list = academy.data.courses || []
    setError('')
    setForm((f) => {
      const pre = list.find((c) => String(c.id) === String(f.courseId))
      return pre ? { ...f, grade: pre.year || f.grade } : { ...f, courseId: '' }
    })
  }, [academy.data])
  useEffect(() => { if (academy.error) setError(TEACHER_UNAVAILABLE) }, [academy.error])

  const chosen = courses.find((c) => String(c.id) === String(form.courseId))
  const teacherYears = sortYears(distinctYears(courses.map((c) => c.year)))
  const yearOptions = distinctYears([form.grade, ...(teacherYears.length ? teacherYears : SCHOOL_YEARS)])
  const visibleCourses = courses.filter((c) => !form.grade || !c.year || sameYear(c.year, form.grade))
  // A paid course is sold with its year's subscription.
  const plan = plans.find((p) => sameYear(p.year, chosen?.year || form.grade)) || null
  const paidChoice = Boolean(chosen && priceOf(chosen) > 0)

  const clearInvalid = (field) => setInvalid((current) => (current?.field === field ? null : current))
  const set = (field) => (e) => { const { value } = e.target; setForm((f) => ({ ...f, [field]: value })); clearInvalid(field) }
  // Picking a course sets the year to the course's year; picking a year drops a course of another year.
  const setCourse = (e) => {
    const { value } = e.target
    const course = courses.find((c) => String(c.id) === value)
    setForm((f) => ({ ...f, courseId: value, grade: course?.year || f.grade }))
  }
  const setGrade = (e) => {
    const grade = e.target.value
    setForm((f) => ({ ...f, grade, courseId: chosen && chosen.year && !sameYear(chosen.year, grade) ? '' : f.courseId }))
    clearInvalid('grade')
  }
  const setTeacherSlug = (e) => {
    setSlug(e.target.value)
    setForm((f) => ({ ...f, courseId: '' }))
    clearInvalid('teacher')
  }

  const reject = (problem) => { setInvalid(problem); setError(''); focusInvalid() }

  const goStep2 = (e) => {
    e.preventDefault()
    const problem = accountProblem(form, emailMode)
    if (problem) return reject(problem)
    setInvalid(null); setError(''); setConflict(false)
    return setStep(2)
  }

  const submit = async (e, emailVerificationToken) => {
    e?.preventDefault()
    const problem = enrollProblem(form, slug)
    if (problem) return reject(problem)
    setInvalid(null)
    if (emailMode && !emailVerificationToken && !created.current) { setVerifyingEmail(true); setError(''); return undefined }
    setSaving(true); setError(''); setConflict(false)
    try {
      // The account may exist already from a try whose sign-in failed; asking again would answer "already registered".
      if (!created.current) {
        const { data } = await api.post('/public/register', registerPayload(form, { slug, emailMode, emailVerificationToken }))
        created.current = data.accessToken
      }
      // Mark the signup done before the session exists, so this page shows the pass instead of redirecting.
      setDone({ course: chosen || null, teacher, plan: paidChoice ? plan : null })
      await loginWithToken(created.current)
      // Hand them their gate pass right away rather than dropping them straight on the dashboard —
      // this QR is what gets scanned at the door, so it's the one thing they need before arriving.
      try {
        const { data: gatePass } = await api.get('/gate/my-pass')
        setPass(gatePass)
        setQr(await qrDataUrl(studentVerifyUrl(gatePass.token), { width: 280 }))
      } catch { /* pass can be re-opened any time from the profile page */ }
      setStep(3)
    } catch (err) {
      setDone(null)
      setVerifyingEmail(false)
      setError(created.current ? SIGN_IN_FAILED : apiErrorMessage(err, 'تعذّر إتمام التسجيل، حاول مرة أخرى'))
      if (err.response?.status === 409) { setConflict(true); setStep(1) }
    } finally {
      setSaving(false)
    }
    return undefined
  }

  const loginHref = slug ? `/login?academy=${encodeURIComponent(slug)}${form.courseId ? `&course=${form.courseId}` : ''}` : '/login'

  return {
    user, fixedSlug, linkedCourse, slug, step, verifyingEmail, form, saving, done, pass, qr, error, conflict, loginHref,
    emailMode, emailCodeLoading: emailCode.loading, teachers, teacher, chosen, yearOptions, visibleCourses,
    plan: paidChoice ? plan : null, formRef,
    errorOf: (field) => (invalid?.field === field ? invalid.message : undefined),
    set, setCourse, setGrade, setTeacherSlug, setSaving, goStep2, submit,
    backToAccount: () => setStep(1),
    cancelVerification: () => setVerifyingEmail(false),
  }
}
