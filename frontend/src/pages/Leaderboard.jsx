import { Medal, Trophy } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { Avatar, EmptyState, Resource, SkeletonList, Tag } from '../components/ui'

const LEVELS = {
  DIAMOND: { label: 'ماسي', tone: 'brand' },
  PLATINUM: { label: 'بلاتيني', tone: 'grape' },
  GOLD: { label: 'ذهبي', tone: 'warning' },
  SILVER: { label: 'فضي', tone: 'neutral' },
  BRONZE: { label: 'برونزي', tone: 'neutral' },
}
/** Podium places: medal colour, and the column each takes from tablet up (second, first, third). */
const PODIUM = [
  { medal: 'bg-sun-400 text-ink-950', place: 'sm:order-2 sm:-mt-4 border-sun-400', label: 'المركز الأول' },
  { medal: 'bg-ink-300 text-ink-900', place: 'sm:order-1', label: 'المركز الثاني' },
  { medal: 'bg-sun-700 text-white', place: 'sm:order-3', label: 'المركز الثالث' },
]
const points = (n) => n.toLocaleString('ar-EG')

function Level({ level }) {
  const meta = LEVELS[level]
  return meta ? <Tag tone={meta.tone}>{meta.label}</Tag> : null
}

export default function Leaderboard() {
  const board = useResource('/dashboard/leaderboard')
  return (
    <Resource resource={board} skeleton={<SkeletonList rows={6} className="h-14" />}
      empty={<div className="card"><EmptyState icon={Trophy} title="لا توجد نقاط بعد" hint="النقاط تُحتسب من نشاطك، وأول من يجمعها يظهر هنا." /></div>}>
      {(rows) => (
        <div className="space-y-6">
          <ol className="grid gap-3 pt-4 sm:grid-cols-3 sm:gap-5" aria-label="المراكز الثلاثة الأولى">
            {rows.slice(0, 3).map((s, i) => (
              <li key={s.studentId} className={`card flex items-center gap-4 p-4 sm:flex-col sm:gap-2 sm:p-5 sm:text-center ${PODIUM[i].place}`}>
                <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${PODIUM[i].medal}`} role="img" aria-label={PODIUM[i].label}>
                  <Medal size={22} aria-hidden="true" />
                </span>
                <Avatar name={s.name} size={48} className="hidden sm:inline-flex" />
                <p className="min-w-0 flex-1 truncate font-semibold text-ink-900 sm:flex-none">{s.name}</p>
                <div className="flex flex-col items-end gap-1 sm:items-center">
                  <p className="tabular font-display text-2xl font-extrabold leading-none text-brand-700">{points(s.points)}</p>
                  <Level level={s.level} />
                </div>
              </li>
            ))}
          </ol>

          {rows.length > 3 && (
            <ol start={4} className="card divide-y divide-ink-100">
              {rows.slice(3).map((s, i) => (
                <li key={s.studentId} className="flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-5">
                  <span className="tabular w-7 text-center font-bold text-ink-500">{i + 4}</span>
                  <Avatar name={s.name} size={38} />
                  <p className="min-w-0 flex-1 truncate font-semibold text-ink-900">{s.name}</p>
                  <span className="hidden sm:inline"><Level level={s.level} /></span>
                  <span className="tabular w-16 text-end font-bold text-brand-700">{points(s.points)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </Resource>
  )
}
