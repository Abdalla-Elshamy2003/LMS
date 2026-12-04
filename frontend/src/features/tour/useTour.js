import { useCallback, useEffect, useMemo, useState } from 'react'
import { buildTour, TOUR_VERSION } from './tourContent'

const storageKey = (userId) => `droos_tour_v${TOUR_VERSION}_${userId}`

/**
 * Saved progress: `reached` is the furthest step index the person has seen, `done` whether they got to the end.
 * `null` means the tour has never been opened. Older saves stored '1' once the tour was closed or finished.
 */
function readProgress(userId) {
  try {
    const raw = localStorage.getItem(storageKey(userId))
    if (raw === null) return null
    if (raw === '1') return { reached: Infinity, done: true }
    const saved = JSON.parse(raw)
    return { reached: Number(saved.reached) || 0, done: Boolean(saved.done) }
  } catch { return null }
}
function writeProgress(userId, progress) {
  try { localStorage.setItem(storageKey(userId), JSON.stringify(progress)) } catch { /* without storage progress lasts for this visit only */ }
}

/**
 * Tour state for one user. Opens by itself once per account (and per tour version), remembers how far the
 * person got, and can be resumed or replayed any time with `start` / `restart`.
 */
export function useTour({ userId, layoutKey, sections }) {
  const steps = useMemo(() => {
    const items = sections.flatMap((section) => section.items)
    const icons = Object.fromEntries(items.map((item) => [item.id, item.icon]))
    return buildTour(layoutKey, new Set(items.map((item) => item.id)), icons)
  }, [layoutKey, sections])

  const [index, setIndex] = useState(-1)
  const [progress, setProgress] = useState(null)
  const active = index >= 0
  const last = steps.length - 1
  const stops = Math.max(0, steps.length - 2) // everything between the welcome and the closing card

  useEffect(() => { setProgress(userId ? readProgress(userId) : null) }, [userId])

  // Wait a beat after the shell paints so the first step's target has a stable position.
  useEffect(() => {
    if (!userId || readProgress(userId)) return
    // Never interrupt a running exam; the tour waits for the next visit.
    const timer = setTimeout(() => { if (!document.querySelector('[data-exam-hall]')) setIndex(0) }, 700)
    return () => clearTimeout(timer)
  }, [userId])

  // Record each step as it is seen.
  useEffect(() => {
    if (!active || !userId) return
    setProgress((prev) => {
      const next = { reached: Math.max(prev?.reached ?? 0, index), done: Boolean(prev?.done) || index >= stops }
      if (prev && next.reached === prev.reached && next.done === prev.done) return prev
      writeProgress(userId, { reached: Number.isFinite(next.reached) ? next.reached : last, done: next.done })
      return next
    })
  }, [active, index, last, stops, userId])

  const done = Boolean(progress?.done)
  const reached = Math.min(progress?.reached ?? 0, last)
  const completed = done ? stops : Math.min(Math.max(reached, 0), stops)

  const close = useCallback(() => setIndex(-1), [])
  const restart = useCallback(() => setIndex(0), [])
  // Pick up where the person stopped; once finished, play it again from the start.
  const start = useCallback(() => setIndex(done || reached >= last ? 0 : reached), [done, reached, last])
  const next = useCallback(() => setIndex((i) => (i + 1 > last ? -1 : i + 1)), [last])
  const back = useCallback(() => setIndex((i) => Math.max(0, i - 1)), [])

  return {
    active, index, steps, step: active ? steps[index] : null, total: steps.length,
    completed, stops, done, started: Boolean(progress),
    start, restart, next, back, close,
  }
}
