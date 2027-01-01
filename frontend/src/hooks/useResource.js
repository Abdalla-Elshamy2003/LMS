import { useCallback, useEffect, useRef, useState } from 'react'
import api from '../lib/api'
import { apiErrorMessage, httpStatus } from '../lib/apiError'

const LOAD_FAILED = 'تعذّر تحميل البيانات. حاول مرة أخرى.'
const SAVE_FAILED = 'تعذّر تنفيذ العملية. حاول مرة أخرى.'

/**
 * Loads one API resource and tracks its three honest states: loading, error, data.
 * Stale responses are ignored, so changing `url` or `params` mid-flight never shows the wrong result. New params keep
 * the old rows on screen until the answer comes (paging, search); another resource, or a failure, clears them.
 *
 *   const { data, loading, error, status, reload, setData } = useResource('/students', { params: { q } })
 *
 * `status` is the HTTP status of the last response (null for a network failure), so a 404 can be told from an outage.
 *
 * Pass `url = null` to skip loading (for example, until an id is known).
 */
export function useResource(url, { params, initial = null, select, client = api, deps = [] } = {}) {
  const [state, setState] = useState({ data: initial, loading: Boolean(url), error: null, status: null, idle: !url })
  const ticket = useRef(0)
  const paramsKey = JSON.stringify(params ?? null)
  const shown = useRef(null)

  const load = useCallback(() => {
    const path = url?.split('?')[0], request = `${url} ${paramsKey}`
    if (!url) { shown.current = null; setState({ data: initial, loading: false, error: null, status: null, idle: true }); return Promise.resolve(initial) }
    const mine = ++ticket.current
    const other = shown.current && shown.current.path !== path
    if (other) shown.current = null
    setState((s) => ({ data: other ? initial : s.data, loading: true, error: null, status: null, idle: false }))
    return client.get(url, { params })
      .then((res) => {
        const data = select ? select(res.data) : res.data
        if (mine === ticket.current) { shown.current = { path, request }; setState({ data, loading: false, error: null, status: res.status }) }
        return data
      })
      .catch((err) => {
        if (mine !== ticket.current) return
        // A failed refresh of the same request keeps what it showed; the answer to an older question must go.
        const stale = shown.current && shown.current.request !== request
        if (stale) shown.current = null
        setState((s) => ({ data: stale ? initial : s.data, loading: false, error: apiErrorMessage(err, LOAD_FAILED), status: httpStatus(err) }))
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, paramsKey, client, ...deps])

  useEffect(() => { load(); return () => { ticket.current++ } }, [load])

  const setData = useCallback((next) => setState((s) => ({ ...s, data: typeof next === 'function' ? next(s.data) : next })), [])
  // The render in which a url first appears comes before its request starts, and must not look like an empty answer.
  const { idle, ...visible } = state
  return { ...visible, loading: state.loading || Boolean(url && idle), reload: load, setData }
}

/**
 * Wraps a write (POST/PUT/DELETE) with pending and error state, and blocks double submission.
 *
 *   const save = useAction((body) => api.post('/students', body), { onSuccess: reload })
 *   <button disabled={save.pending} onClick={() => save.run(form)}>
 */
export function useAction(fn, { onSuccess, fallback = SAVE_FAILED } = {}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)
  const busy = useRef(false)
  const run = useCallback(async (...args) => {
    if (busy.current) return undefined
    busy.current = true; setPending(true); setError(null)
    try {
      const res = await fn(...args)
      onSuccess?.(res?.data ?? res, ...args)
      return res
    } catch (err) {
      setError(apiErrorMessage(err, fallback))
      return undefined
    } finally { busy.current = false; setPending(false) }
  }, [fn, onSuccess, fallback])
  return { run, pending, error, clearError: () => setError(null) }
}
