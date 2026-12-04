import { useEffect, useRef, useState } from 'react'
import { useResource } from '../../hooks/useResource'
import { BLOCKED_NOTICE_KEY } from '../../lib/apiError'

/** Whether students can sign in and sign up with a code sent to their email (off until mail is configured). */
export function useEmailCodeStatus() {
  const { data, loading } = useResource('/auth/email-code/status')
  return { ready: Boolean(data?.available), loading }
}

/**
 * Moves focus to the first field marked invalid after a failed submit.
 *   const [formRef, focusInvalid] = useFocusInvalid()   // call focusInvalid() once the errors are set
 */
export function useFocusInvalid() {
  const ref = useRef(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (tick) ref.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [tick])
  return [ref, () => setTick((t) => t + 1)]
}

/** Why the person is blocked: left by the app when a block ended their session, or set by a sign-in attempt. */
export function useBlockedNotice() {
  const state = useState(() => {
    try { return sessionStorage.getItem(BLOCKED_NOTICE_KEY) || '' } catch { return '' }
  })
  // Read once above, cleared here: an initializer may run twice, and must not lose the notice the first time.
  useEffect(() => { try { sessionStorage.removeItem(BLOCKED_NOTICE_KEY) } catch { /* nothing to clear */ } }, [])
  return state
}
