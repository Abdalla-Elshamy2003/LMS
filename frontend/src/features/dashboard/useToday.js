import { useResource } from '../../hooks/useResource'
import { isUpcoming, nextOccurrence } from '../learning/schedule/schedule.config'

/**
 * What the timetable says about today: today's sessions, the nearest one, and the next hand-ins and exams.
 * Pass `enabled = false` for roles that have no timetable (the request is skipped).
 */
export function useToday(enabled = true) {
  const { data, loading, error, reload } = useResource(enabled ? '/schedule' : null)
  if (!enabled) return null
  const slots = data?.slots || []
  const day = new Date().getDay()
  return {
    loading: loading && !data,
    error: data ? null : error,
    reload,
    sessions: slots.filter((s) => s.dayOfWeek === day).sort((a, b) => a.startTime.localeCompare(b.startTime)),
    next: nextOccurrence(slots),
    upcoming: (data?.agenda || []).filter(isUpcoming).slice(0, 3),
  }
}
