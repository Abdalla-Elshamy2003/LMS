import { useId, useMemo } from 'react'
import { groupCourses } from '../../lib/courseOptions'

/**
 * The one way to pick a course. Grouped by subject, with the teacher's name where titles repeat.
 * `allLabel` adds the "no filter" choice; `hideLabel` keeps the label for screen readers only (filter rows).
 */
export default function CourseSelect({ courses, value, onChange, label = 'الكورس', allLabel, hideLabel = false, className = '', ...rest }) {
  const id = useId()
  const groups = useMemo(() => groupCourses(courses || []), [courses])
  return (
    <div className={className}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'label'}>{label}</label>
      <select id={id} className="input w-full" value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest}>
        {allLabel && <option value="">{allLabel}</option>}
        {groups.map((g) => (
          <optgroup key={g.subject} label={g.subject}>
            {g.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </optgroup>
        ))}
      </select>
    </div>
  )
}
