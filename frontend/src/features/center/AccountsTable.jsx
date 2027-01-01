import DataTable from '../_shared/DataTable'
import { Money } from './centerUi'
import { num, percentsText } from './centerUtils'

const TOTAL = 'total'
const GENERAL = 'general'

const money = (key, tone) => ({ key, cell: (l) => <span className={tone ? tone(l) : ''}><Money value={l[key]} /></span> })
const bold = (l) => (l.kind === TOTAL ? 'font-bold' : '')

/** Columns per teacher line; the general-books line and the totals line reuse them. */
const COLUMNS = [
  {
    key: 'teacher', header: 'المدرس', primary: true,
    cell: (l) => (l.kind === TOTAL ? <b className="font-bold text-ink-900">الإجمالي</b>
      : l.kind === GENERAL ? <span className="text-ink-600">كتب السنتر العامة</span>
        : <><b className="font-semibold text-ink-900">{l.teacherName}</b><span className="block text-xs text-ink-600">{l.subject}</span></>),
  },
  { key: 'sessions', header: 'الحصص', cell: (l) => (l.kind === GENERAL ? '—' : <span className={bold(l)}>{num(l.sessions)}</span>) },
  { key: 'attendances', header: 'الحضور', cell: (l) => (l.kind === GENERAL ? '—' : <span className={bold(l)}>{num(l.attendances)}</span>) },
  { ...money('due', bold), header: 'المستحق' },
  { ...money('collected', (l) => `text-emerald-800 ${l.kind === TOTAL ? 'font-bold' : 'font-semibold'}`), header: 'المحصّل' },
  { ...money('outstanding', (l) => (l.kind === TOTAL ? 'font-bold text-amber-800' : Number(l.outstanding) > 0 ? 'font-semibold text-amber-800' : 'text-ink-600')), header: 'الباقي' },
  { key: 'centerPercent', header: 'نسبة السنتر', hideOnMobile: true, cell: (l) => (l.kind ? '—' : percentsText(l)) },
  { ...money('centerShare', (l) => `text-brand-800 ${l.kind === TOTAL ? 'font-bold' : 'font-semibold'}`), header: 'نصيب السنتر' },
  { ...money('teacherShare', (l) => `text-ink-900 ${l.kind === TOTAL ? 'font-bold' : 'font-semibold'}`), header: 'نصيب المدرس' },
  { key: 'books', header: 'الكتب', cell: (l) => <span className={`text-xs ${bold(l)}`}>{num(l.booksDelivered)} · <Money value={l.booksIncome} /></span> },
]

/** Per teacher: sessions, attendance, what was due and collected, and how the collected money splits; then the totals. */
export default function AccountsTable({ teachers, generalBooks, totals }) {
  const hasGeneral = Number(generalBooks.booksDelivered) > 0
  const rows = teachers.length || hasGeneral ? [
    ...teachers.map((l) => ({ ...l, id: l.teacherId })),
    ...(hasGeneral ? [{ ...generalBooks, id: GENERAL, kind: GENERAL }] : []),
    { ...totals, id: TOTAL, kind: TOTAL },
  ] : []
  return (
    <DataTable caption="حساب كل مدرس" columns={COLUMNS} rows={rows} topic="payments" minWidth="min-w-[920px]"
      empty={{ title: 'مفيش حركة في الفترة دي.' }} />
  )
}
