import { Medal } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { Avatar, Card, EmptyState, Resource, SkeletonList, Tag } from '../components/ui'
import PageHero from '../components/shell/PageHero'
import DataTable from '../features/_shared/DataTable'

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

const COLUMNS = [
  { key: 'rank', header: 'المركز', className: 'w-20', cell: (s) => <span className="tabular font-bold text-ink-500">{points(s.rank)}</span> },
  {
    key: 'name', header: 'الاسم', primary: true,
    cell: (s) => (
      <span className="flex items-center gap-3">
        <Avatar name={s.name} size={34} />
        <span className="min-w-0 truncate font-semibold text-ink-900">{s.name}</span>
      </span>
    ),
  },
  { key: 'level', header: 'المستوى', hideOnMobile: true, cell: (s) => <Level level={s.level} /> },
  { key: 'points', header: 'النقاط', align: 'end', cell: (s) => <b className="tabular text-brand-700">{points(s.points)}</b> },
]

export default function Leaderboard() {
  return (
    <>
      <PageHero />
      <Board />
    </>
  )
}

function Board() {
  const board = useResource('/dashboard/leaderboard')
  return (
    <Resource resource={board} skeleton={<SkeletonList rows={6} className="h-14" />}
      empty={<div className="card"><EmptyState topic="generic" title="لا توجد نقاط بعد" hint="النقاط تُحتسب من نشاطك، وأول من يجمعها يظهر هنا." /></div>}>
      {(rows) => (
        <div className="space-y-6">
          <ol className="grid gap-3 pt-4 sm:grid-cols-3 sm:gap-5" aria-label="المراكز الثلاثة الأولى">
            {rows.slice(0, 3).map((s, i) => (
              <Card as="li" key={s.studentId} mark ink="sun" padding="p-4 sm:p-5" className={`flex items-center gap-4 sm:flex-col sm:gap-2 sm:text-center ${PODIUM[i].place}`}>
                <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${PODIUM[i].medal}`} role="img" aria-label={PODIUM[i].label}>
                  <Medal size={22} aria-hidden="true" />
                </span>
                <Avatar name={s.name} size={48} className="hidden sm:inline-flex" />
                <p className="min-w-0 flex-1 truncate font-semibold text-ink-900 sm:flex-none">{s.name}</p>
                <div className="flex flex-col items-end gap-1 sm:items-center">
                  <p className="tabular font-display text-2xl font-extrabold leading-none text-brand-700">{points(s.points)}</p>
                  <Level level={s.level} />
                </div>
              </Card>
            ))}
          </ol>

          {rows.length > 3 && (
            <DataTable caption="بقية الترتيب" columns={COLUMNS} rows={rows.slice(3).map((s, i) => ({ ...s, rank: i + 4 }))}
              rowKey={(s) => s.studentId} topic="students" pageSize={25} maxHeight={null} />
          )}
        </div>
      )}
    </Resource>
  )
}
