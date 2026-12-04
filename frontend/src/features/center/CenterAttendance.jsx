import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import PageHero from '../../components/shell/PageHero'
import { EmptyState, Resource, SkeletonList } from '../../components/ui'
import AttendanceSheet from './AttendanceSheet'
import { groupLabel, useCenterGroups, useCenterProfile } from './centerData'
import { IconButton } from './centerUi'
import { cairoToday, shiftDay } from './centerUtils'

/** One group on one day: who came (and paid), who was absent, and marking by hand for a student who forgot the card. */
export default function CenterAttendance() {
  const [params, setParams] = useSearchParams()
  const groups = useCenterGroups()
  const center = useCenterProfile()
  const today = cairoToday()
  const groupId = params.get('group') || ''
  const date = params.get('date') || today

  // Opened without a group in the link: start on the first one.
  const firstGroupId = groups.data?.[0]?.id
  useEffect(() => {
    if (!groupId && firstGroupId != null) setParams({ group: String(firstGroupId) }, { replace: true })
  }, [groupId, firstGroupId, setParams])

  const go = (next) => {
    const merged = { group: groupId, date, ...next }
    setParams({ group: merged.group, ...(merged.date && merged.date !== today ? { date: merged.date } : {}) }, { replace: true })
  }

  return (
    <div>
      <PageHero />
      <Resource resource={groups} skeleton={<SkeletonList rows={5} />}
        empty={(
          <div className="card">
            <EmptyState topic="attendance" title="مفيش مجموعات لسه" hint="اعمل المدرسين ومجموعاتهم الأول"
              action={<Link to="/app/center/teachers" className="btn-primary">المدرسين والمجموعات</Link>} />
          </div>
        )}>
        {(list) => (
          <div className="space-y-5">
            <div className="card flex flex-wrap items-center gap-3 p-3 sm:p-4">
              <select className="input min-w-0 flex-1 basis-60" value={groupId} onChange={(e) => go({ group: e.target.value })} aria-label="المجموعة">
                {list.map((g) => <option key={g.id} value={g.id}>{groupLabel(g)}</option>)}
              </select>
              <div className="flex items-center gap-1">
                <IconButton label="اليوم اللي قبله" icon={ChevronRight} onClick={() => go({ date: shiftDay(date, -1) })} />
                <input type="date" className="input w-auto" value={date} max={today} onChange={(e) => e.target.value && go({ date: e.target.value })} aria-label="التاريخ" />
                <IconButton label="اليوم اللي بعده" icon={ChevronLeft} disabled={date >= today} onClick={() => go({ date: shiftDay(date, 1) })} />
              </div>
              {date !== today && <button type="button" className="btn-soft" onClick={() => go({ date: today })}>النهارده</button>}
            </div>

            {groupId && <AttendanceSheet key={`${groupId}|${date}`} groupId={groupId} date={date} centerName={center.data?.name} onPickDate={(d) => go({ date: d })} />}
          </div>
        )}
      </Resource>
    </div>
  )
}
