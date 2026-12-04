import { useCallback, useEffect, useMemo, useState } from 'react'
import { buildTour, TOUR_VERSION } from './tourContent'

const storageKey = (userId) => `droos_tour_v${TOUR_VERSION}_${userId}`

function wasSeen(userId) {
  try { return localStorage.getItem(storageKey(userId)) === '1' } catch { return true }
}
function markSeen(userId) {
  try { localStorage.setItem(storageKey(userId), '1') } catch { /* without storage the tour simply shows again */ }
}

/**
 * First-sign-in tour state for one user. Opens by itself once per account (and per tour version),
 * and can be reopened any time with `start`.
 */
export function useTour({ userId, layoutKey, sections }) {
  const steps = useMemo(() => {
    const visible = new Set(sections.flatMap((section) => section.items.map((item) => item.id)))
    return buildTour(layoutKey, visible)
  }, [layoutKey, sections])

  const [index, setIndex] = useState(-1)
  const active = index >= 0

  // Wait a beat after the shell paints so the first step's target has a stable position.
  useEffect(() => {
    if (!userId || wasSeen(userId)) return
    const timer = setTimeout(() => setIndex(0), 700)
    return () => clearTimeout(timer)
  }, [userId])

  const close = useCallback(() => { setIndex(-1); if (userId) markSeen(userId) }, [userId])
  const start = useCallback(() => setIndex(0), [])
  const next = useCallback(() => setIndex((i) => (i + 1 >= steps.length ? (userId && markSeen(userId), -1) : i + 1)), [steps.length, userId])
  const back = useCallback(() => setIndex((i) => Math.max(0, i - 1)), [])

  return { active, index, step: active ? steps[index] : null, total: steps.length, start, next, back, close }
}
