import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

/**
 * Keeps unsaved work from being lost by a click on the menu or a closed tab. While `active`, a link that leaves this
 * screen calls `onLeave(go)` instead of opening; call `go()` to leave anyway. `stays(url)` names the links that keep it.
 */
export function useLeaveGuard(active, onLeave, stays) {
  const navigate = useNavigate()
  const latest = useRef({})
  latest.current = { onLeave, stays }

  useEffect(() => {
    if (!active) return undefined
    const unload = (e) => { e.preventDefault(); e.returnValue = '' }
    const click = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const link = e.target.closest?.('a[href]')
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return
      const url = new URL(link.href, window.location.href)
      if (url.origin !== window.location.origin || latest.current.stays(url)) return
      e.preventDefault(); e.stopPropagation()
      latest.current.onLeave(() => navigate(url.pathname + url.search + url.hash))
    }
    window.addEventListener('beforeunload', unload)
    document.addEventListener('click', click, true)
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', click, true) }
  }, [active, navigate])
}
