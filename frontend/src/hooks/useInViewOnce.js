import { useEffect, useRef, useState } from 'react'

/** True from the first time the element scrolls into view; stays true afterwards. */
export function useInViewOnce({ margin = '-10% 0px' } = {}) {
  const ref = useRef(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!node || seen) return
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return }
    const io = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setSeen(true); io.disconnect() } }, { rootMargin: margin })
    io.observe(node)
    return () => io.disconnect()
  }, [margin, seen])
  return [ref, seen]
}
