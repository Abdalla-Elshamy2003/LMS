import { useEffect } from 'react'

const TYPED_INTO = ['INPUT', 'SELECT', 'TEXTAREA']
const TAB_GRACE = 15000

/**
 * Keeps the focus on a card reader's input: a reader is a keyboard, and without the focus a scan goes nowhere.
 * Leaves it alone while someone types in another field, a dialog is open, or a person is moving with Tab.
 */
export function useReaderFocus(inputRef, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined
    let tabbedAt = -TAB_GRACE
    const onKey = (e) => { if (e.key === 'Tab') tabbedAt = performance.now() }
    const focus = () => {
      const active = document.activeElement
      if (active === inputRef.current || performance.now() - tabbedAt < TAB_GRACE) return
      if (document.querySelector('[role="dialog"]') || (active && TYPED_INTO.includes(active.tagName))) return
      inputRef.current?.focus({ preventScroll: true })
    }
    focus()
    const timer = setInterval(focus, 1500)
    window.addEventListener('focus', focus)
    window.addEventListener('keydown', onKey)
    return () => { clearInterval(timer); window.removeEventListener('focus', focus); window.removeEventListener('keydown', onKey) }
  }, [inputRef, enabled])
}
