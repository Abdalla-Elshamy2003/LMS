import { useRef, useState } from 'react'
import { useAction } from '../../hooks/useResource'
import { scheduleProblem } from '../../components/WeeklySchedulePicker'
import { teacherProblems } from './teacherRules'

/**
 * State of the add/edit teacher forms: values, the message beside each field, and saving. Fields are checked on submit,
 * and a field's message goes as soon as it is edited. `send(values, schedule)` makes the request.
 */
export function useTeacherForm({ initial, initialSchedule, needPassword = false, needEmail = true, send, onSaved }) {
  const [values, setValues] = useState(initial)
  const [when, setWhen] = useState(initialSchedule)
  const [problems, setProblems] = useState({})
  const formRef = useRef(null)
  const save = useAction(send, { onSuccess: onSaved })
  const drop = (key) => setProblems(({ [key]: _, ...rest }) => rest)

  const submit = (e) => {
    e.preventDefault()
    const schedule = scheduleProblem(when)
    const found = { ...teacherProblems(values, { needPassword, needEmail }), ...(schedule ? { schedule } : {}) }
    setProblems(found)
    if (Object.keys(found).length === 0) return save.run(values, when)
    requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus())
    return undefined
  }

  // The one refusal that belongs to a field: an address somebody else already signs in with.
  const emailTaken = save.error?.includes('البريد الإلكتروني') ? save.error : ''
  return {
    formRef, submit, when, pending: save.pending,
    problems: emailTaken ? { email: emailTaken, ...problems } : problems,
    error: emailTaken ? '' : save.error,
    setWhen: (next) => { setWhen(next); drop('schedule') },
    bind: (key) => ({
      value: values[key],
      onChange: (e) => { const { value } = e.target; setValues((f) => ({ ...f, [key]: value })); drop(key); if (key === 'email') save.clearError() },
    }),
  }
}
