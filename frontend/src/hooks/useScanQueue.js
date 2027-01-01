import { useCallback, useRef, useState } from 'react'

/**
 * Scans wait their turn instead of being lost while one is on its way: a fast reader at a busy door sends the next card
 * before the last answer arrives. The same code twice in a row is one card read twice, so it is taken once.
 * `handle(code)` must settle its own errors.
 */
export function useScanQueue(handle) {
  const latest = useRef(handle)
  latest.current = handle
  const queue = useRef([])
  const [waiting, setWaiting] = useState(0) // the running one included

  const push = useCallback(async (raw) => {
    const code = String(raw || '').trim()
    if (!code || queue.current.at(-1) === code) return
    queue.current.push(code)
    setWaiting(queue.current.length)
    if (queue.current.length > 1) return // already draining
    while (queue.current.length) {
      await latest.current(queue.current[0])
      queue.current.shift()
      setWaiting(queue.current.length)
    }
  }, [])

  return { push, waiting, busy: waiting > 0 }
}
