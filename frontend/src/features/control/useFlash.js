import { useCallback, useState } from 'react'
import { apiErrorMessage } from '../../lib/apiError'
import { useAction } from '../../hooks/useResource'

const NONE = { ok: '', error: '' }

/** One success-or-failure message for a screen. `say(text)` reports success, `fail(error, fallback)` a failure. */
export function useFlash(initial = '', { onChange } = {}) {
  const [flash, setFlash] = useState({ ok: initial || '', error: '' })
  const say = useCallback((ok) => { setFlash({ ok, error: '' }); onChange?.() }, [onChange])
  const fail = useCallback((e, fallback) => { setFlash({ ok: '', error: apiErrorMessage(e, fallback) }); onChange?.() }, [onChange])
  const clear = useCallback(() => setFlash(NONE), [])
  return { flash, say, fail, clear }
}

/**
 * A write whose failure goes to the screen's flash message: `fail(error, fallback)` keeps the server's own words
 * when it sent some. Pending state and the double-submit guard come from `useAction`.
 */
export function useFlashAction(fn, { fail, fallback, onSuccess, onError } = {}) {
  return useAction(async (...args) => {
    try { return await fn(...args) } catch (e) { fail?.(e, fallback); onError?.(e); throw e }
  }, { onSuccess })
}

/** A write that reports failure in place (inside a dialog), with a fallback message specific to the task. */
export function useLocalAction(fn, { fallback, onSuccess } = {}) {
  return useAction(async (...args) => {
    try { return await fn(...args) } catch (e) {
      throw Object.assign(new Error(fallback), { response: { data: { message: apiErrorMessage(e, fallback) } } })
    }
  }, { onSuccess })
}
