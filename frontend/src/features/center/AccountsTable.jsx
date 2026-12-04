import { DataTable, Money, Td } from './centerUi'
import { num } from './centerUtils'

const COLUMNS = ['المدرس', 'الحصص', 'الحضور', 'المستحق', 'المحصّل', 'الباقي', 'نسبة السنتر', 'نصيب السنتر', 'نصيب المدرس', 'الكتب']

const BooksCell = ({ line }) => <Td className="text-xs">{num(line.booksDelivered)} · <Money value={line.booksIncome} /></Td>

/** Per teacher: sessions, attendance, what was due and collected, and how the collected money splits. */
export default function AccountsTable({ teachers, generalBooks, totals: t }) {
  return (
    <DataTable columns={COLUMNS} minWidth="min-w-[920px]"
      foot={(
        <tfoot>
          <tr className="border-t-2 border-ink-200 bg-ink-50 font-bold text-ink-900">
            <Td>الإجمالي</Td><Td>{num(t.sessions)}</Td><Td>{num(t.attendances)}</Td><Td><Money value={t.due} /></Td>
            <Td className="text-emerald-800"><Money value={t.collected} /></Td><Td className="text-amber-800"><Money value={t.outstanding} /></Td><Td />
            <Td className="text-brand-800"><Money value={t.centerShare} /></Td><Td><Money value={t.teacherShare} /></Td>
            <BooksCell line={t} />
          </tr>
        </tfoot>
      )}>
      {teachers.length === 0 && <tr><Td colSpan={COLUMNS.length} className="py-6 text-center text-ink-600">مفيش حركة في الفترة دي.</Td></tr>}
      {teachers.map((l) => (
        <tr key={l.teacherId}>
          <Td><b className="font-semibold text-ink-900">{l.teacherName}</b><span className="block text-xs text-ink-600">{l.subject}</span></Td>
          <Td>{num(l.sessions)}</Td>
          <Td>{num(l.attendances)}</Td>
          <Td><Money value={l.due} /></Td>
          <Td className="font-semibold text-emerald-800"><Money value={l.collected} /></Td>
          <Td className={Number(l.outstanding) > 0 ? 'font-semibold text-amber-800' : 'text-ink-600'}><Money value={l.outstanding} /></Td>
          <Td>{num(l.centerPercent)}٪</Td>
          <Td className="font-semibold text-brand-800"><Money value={l.centerShare} /></Td>
          <Td className="font-semibold text-ink-900"><Money value={l.teacherShare} /></Td>
          <BooksCell line={l} />
        </tr>
      ))}
      {Number(generalBooks.booksDelivered) > 0 && (
        <tr className="text-ink-600">
          <Td colSpan={COLUMNS.length - 1}>كتب السنتر العامة</Td>
          <BooksCell line={generalBooks} />
        </tr>
      )}
    </DataTable>
  )
}
