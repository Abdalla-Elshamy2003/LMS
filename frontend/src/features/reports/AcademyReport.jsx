import { Link } from 'react-router-dom'
import { EmptyState } from '../../components/ui'
import { fmtNum, fmtRate } from '../../lib/format'
import { DataTable } from '../_shared'
import { reportPages } from './reportPages'
import { ReportHeader, ReportSignature, Stat } from './ReportParts'

const count = (key, header) => ({ key, header, align: 'center', cell: (r) => fmtNum(r[key]) })

const COLUMNS = [
  { key: 'rank', header: '#', hideOnMobile: true, className: 'font-bold text-ink-500', cell: (r) => fmtNum(r.rank) },
  { key: 'fullName', header: 'الطالب', primary: true, sortable: true, cell: (r) => <Link to={`/app/students/${r.studentId}`} className="font-semibold text-ink-900 hover:text-brand-700 hover:underline">{r.fullName}</Link> },
  { key: 'code', header: 'الكود', cell: (r) => <bdi dir="ltr" className="whitespace-nowrap text-xs">{r.code}</bdi> },
  { key: 'grade', header: 'الصف', cell: (r) => r.grade || '—' },
  count('sessions', 'الحصص'), count('attended', 'حضر'), { ...count('absent', 'غاب'), sortable: true },
  { key: 'attendanceRate', header: 'الحضور', align: 'end', sortable: true, cell: (r) => fmtRate(r.attendanceRate) },
  count('assessments', 'التقييمات'),
  { key: 'averagePercent', header: 'المتوسط', align: 'end', sortable: true, cell: (r) => <b>{fmtRate(r.averagePercent)}</b> },
]

function Totals({ totals: t = {} }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      <Stat label="عدد الطلاب" value={fmtNum(t.students)} />
      <Stat label="متوسط الدرجات" value={fmtRate(t.averagePercent)} />
      <Stat label="متوسط الحضور" value={fmtRate(t.attendanceRate)} />
    </div>
  )
}

/** On screen: a page of students at a time, sortable. */
export function AcademyView({ data }) {
  if (!data.rows.length) return <EmptyState topic="students" title="لا توجد بيانات في هذه الفترة" hint="جرّب فترة تانية أو كورس مختلف" />
  return (
    <div className="space-y-6">
      <Totals totals={data.totals} />
      <DataTable caption="الطلاب: الحضور والدرجات" columns={COLUMNS} rows={data.rows} rowKey={(r) => r.studentId} maxHeight={null} dense topic="students" />
    </div>
  )
}

const HEADERS = ['#', 'الطالب', 'الكود', 'الصف', 'الحصص', 'حضر', 'غاب', 'الحضور', 'التقييمات', 'المتوسط']

/** On paper: every student, split into A4 pages that each repeat the table's head. */
export function AcademyDocument({ data }) {
  const pages = reportPages(data.rows)
  return pages.map((rows, i) => (
    <div key={i} data-report-page className="report-page flex min-h-[1090px] w-[780px] flex-col bg-white p-8 text-ink-800">
      {i === 0 && <><ReportHeader period={data.period} course={data.course} /><Totals totals={data.totals} /></>}
      <table className={`w-full table-fixed text-start text-[12px] ${i === 0 ? 'mt-5' : ''}`}>
        <colgroup>{[44, 158, 84, 120, 48, 44, 44, 56, 62, 56].map((w, n) => <col key={n} style={{ width: w }} />)}</colgroup>
        <thead><tr className="border-b border-ink-200 text-[11px] text-ink-500">{HEADERS.map((h) => <th key={h} scope="col" className="py-2 text-start">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.studentId} className="h-9 border-b border-ink-100">
              <td className="font-bold text-ink-500">{fmtNum(r.rank)}</td>
              <td className="truncate font-bold">{r.fullName}</td>
              <td className="truncate text-ink-600">{r.code}</td>
              <td className="truncate text-ink-600">{r.grade}</td>
              <td>{fmtNum(r.sessions)}</td><td>{fmtNum(r.attended)}</td><td>{fmtNum(r.absent)}</td><td>{fmtRate(r.attendanceRate)}</td>
              <td>{fmtNum(r.assessments)}</td><td className="font-bold">{fmtRate(r.averagePercent)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ReportSignature className="mt-auto" page={pages.length > 1 ? `صفحة ${fmtNum(i + 1)} من ${fmtNum(pages.length)}` : ''} />
    </div>
  ))
}
