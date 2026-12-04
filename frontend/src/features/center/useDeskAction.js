import { useCallback, useState } from 'react'
import { apiErrorMessage } from '../../lib/apiError'
import { useAction } from '../../hooks/useResource'

/**
 * The writes of a desk screen (mark present, collect, lock, delete…): one at a time, then the list reloads and the
 * outcome is said in words. `busyKey` names the row that is being saved.
 *
 *   const desk = useDeskAction(reload)
 *   desk.run({ key: `p${id}`, call: () => api.put(…), ok: 'اتحفظ', fail: 'تعذّر الحفظ' })
 */
export function useDeskAction(reload) {
  const [notice, setNotice] = useState(null)
  const [busyKey, setBusyKey] = useState(null)

  const task = useCallback(async ({ key = true, call, ok, fail = 'تعذّر تنفيذ الطلب' }) => {
    setBusyKey(key)
    try {
      const res = await call()
      await reload?.()
      const text = typeof ok === 'function' ? ok(res?.data) : ok
      setNotice(text ? { tone: 'success', text } : null)
      return res
    } catch (e) {
      setNotice({ tone: 'danger', text: apiErrorMessage(e, fail) })
      return undefined
    } finally {
      setBusyKey(null)
    }
  }, [reload])

  const { run, pending } = useAction(task)
  const say = useCallback((text) => setNotice({ tone: 'success', text }), [])
  return { run, pending, busyKey, notice, say }
}
