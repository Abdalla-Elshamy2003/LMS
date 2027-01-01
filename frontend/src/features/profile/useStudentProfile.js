import { useCallback, useEffect, useState } from 'react'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'

const PAGE_SIZE = 30

/**
 * Everything one student record needs: the detail, the gradebook and a paged timeline.
 * Without a route id the signed-in student's own record is resolved first.
 */
export function useStudentProfile(routeId) {
  const [resolvedId, setResolvedId] = useState(routeId || null)
  const [detail, setDetail] = useState(null)
  const [timeline, setTimeline] = useState([])
  const [timelinePage, setTimelinePage] = useState(0)
  const [timelineTotalPages, setTimelineTotalPages] = useState(1)
  const [loadingMore, setLoadingMore] = useState(false)
  const [grades, setGrades] = useState(null)
  const [moreError, setMoreError] = useState('')
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const [failure, setFailure] = useState(null) // 'forbidden' | 'missing' | 'error'

  useEffect(() => {
    setLoading(true)
    setFailure(null)
    setTimelinePage(0)
    const load = async () => {
      let target = routeId
      if (!target) {
        const self = await api.get('/students/me')
        target = self.data.summary.id
      }
      setResolvedId(target)
      const [s, t, g] = await Promise.all([
        api.get(`/students/${target}`),
        api.get(`/students/${target}/timeline`, { params: { page: 0, size: PAGE_SIZE } }),
        api.get(`/gradebook/student/${target}`),
      ])
      setDetail(s.data)
      setTimeline(t.data.content)
      setTimelineTotalPages(t.data.totalPages)
      setGrades(g.data)
    }
    load().catch((e) => {
      const status = e?.response?.status
      setDetail(null)
      setFailure(status === 403 ? 'forbidden' : status === 404 ? 'missing' : 'error')
    }).finally(() => setLoading(false))
  }, [routeId, attempt])

  const loadMoreTimeline = async () => {
    const next = timelinePage + 1
    setLoadingMore(true)
    setMoreError('')
    try {
      const r = await api.get(`/students/${resolvedId}/timeline`, { params: { page: next, size: PAGE_SIZE } })
      setTimeline((prev) => [...prev, ...r.data.content])
      setTimelinePage(next)
    } catch (e) {
      setMoreError(apiErrorMessage(e, 'باقي النشاط ما اتحملش، جرّب تاني'))
    } finally {
      setLoadingMore(false)
    }
  }

  // A grade moves the averages too, so both are read again, without the page's loading state.
  const refresh = useCallback(async () => {
    const [s, g] = await Promise.all([api.get(`/students/${resolvedId}`), api.get(`/gradebook/student/${resolvedId}`)])
    setDetail(s.data)
    setGrades(g.data)
  }, [resolvedId])

  return {
    resolvedId, detail, failure, grades, timeline, loading, loadingMore, moreError,
    hasMoreTimeline: timelinePage + 1 < timelineTotalPages,
    loadMoreTimeline, refresh, retry: () => setAttempt((n) => n + 1),
  }
}
