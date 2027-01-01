import { useEffect, useRef } from 'react'

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]'

/** Open dialogs, oldest first: only the last one answers the keyboard, and the page scrolls again when none is left. */
const openDialogs = []

function lockScroll(locked) {
  const root = document.documentElement
  const hasScrollbar = window.innerWidth > root.clientWidth
  root.style.overflow = locked ? 'hidden' : ''
  // Keeps the scrollbar's place, so the page does not jump sideways.
  root.style.scrollbarGutter = locked && hasScrollbar ? 'stable' : ''
}

/**
 * The accessible-dialog contract in one place: focus moves in, Tab stays inside, Escape closes, the page behind does
 * not scroll, and focus returns to whatever opened the dialog. Returns the ref to put on the dialog element.
 */
export function useDialog(open, onClose) {
  const dialogRef = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    const me = {}
    if (openDialogs.push(me) === 1) lockScroll(true)
    const trigger = document.activeElement
    const node = dialogRef.current
    const focusables = () => (node ? Array.from(node.querySelectorAll(FOCUSABLE)) : [])
      .filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0)
    ;(focusables()[0] || node)?.focus()

    const onKeyDown = (e) => {
      if (openDialogs[openDialogs.length - 1] !== me) return
      if (e.key === 'Escape') { e.stopImmediatePropagation(); closeRef.current?.(); return }
      if (e.key !== 'Tab') return
      const items = focusables()
      if (items.length === 0) return
      const first = items[0], last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      openDialogs.splice(openDialogs.indexOf(me), 1)
      if (openDialogs.length === 0) lockScroll(false)
      trigger?.focus?.()
    }
  }, [open])

  return dialogRef
}
