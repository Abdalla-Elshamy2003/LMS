import { History, Pencil, Power, Printer, QrCode, RefreshCw, Trash2 } from 'lucide-react'
import { Tag } from '../../components/ui'
import DataTable from '../_shared/DataTable'
import { Code, Phone } from './centerUi'
import { num } from './centerUtils'

/** The columns of the students table. Selection and the one-tap actions come in from the page. */
function studentColumns({ selected, onToggle, actions }) {
  return [
    {
      key: 'name', header: 'الطالب', primary: true,
      cell: (s) => (
        <div className="flex items-center gap-3">
          <label className="grid h-11 w-8 shrink-0 place-items-center">
            <input type="checkbox" className="h-5 w-5" checked={selected.has(s.id)} onChange={() => onToggle(s.id)} aria-label={`اختيار ${s.name}`} />
          </label>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">
              <span className="truncate">{s.name}</span> {!s.active && <Tag>موقوف</Tag>}
            </p>
            <p className="text-xs text-ink-600">كود <Code className="font-bold text-brand-800">{s.code}</Code></p>
          </div>
        </div>
      ),
    },
    {
      key: 'group', header: 'المدرس والمجموعة',
      cell: (s) => (
        <p className="min-w-0 text-xs leading-5 text-ink-600">
          <b className="font-semibold text-ink-800">{s.teacherName}</b> · {s.subject}<br />{s.daysLabel} · {s.timeLabel}
        </p>
      ),
    },
    {
      key: 'phones', header: 'التليفون',
      cell: (s) => {
        const phones = [s.phone, s.parentPhone].filter(Boolean)
        return (
          <p className="min-w-0 text-xs text-ink-600">
            {phones.length === 0 ? <span className="text-ink-400">من غير تليفون</span>
              : phones.map((phone, i) => <span key={phone + i}>{i > 0 && ' / '}<Phone value={phone} /></span>)}
          </p>
        )
      },
    },
    {
      key: 'open', header: 'الكارت والحضور', align: 'end',
      cell: (s) => (
        <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
          <button type="button" className="btn-ghost px-4" onClick={() => actions.card(s)}><QrCode size={16} aria-hidden="true" /> الكارت</button>
          <button type="button" className="btn-ghost px-4" onClick={() => actions.history(s)}><History size={16} aria-hidden="true" /> الحضور</button>
        </div>
      ),
    },
  ]
}

/**
 * Every student as a row of the shared table (a stacked record on a phone). The card and the attendance are one tap
 * away; the rarer actions sit in the row's menu. Picking rows feeds the card printing.
 */
export default function StudentsList({ students, selected, onToggle, allSelected, onSelectAll, onPrint, actions, emptyHint }) {
  const menu = (s) => [
    { label: 'تعديل البيانات', icon: Pencil, onClick: () => actions.edit(s) },
    { label: s.active ? 'إيقاف' : 'تفعيل', icon: Power, onClick: () => actions.setActive(s) },
    { label: 'كارت جديد (لو ضاع)', icon: RefreshCw, onClick: () => actions.newCard(s) },
    { label: 'مسح الطالب', icon: Trash2, danger: true, onClick: () => actions.remove(s) },
  ]
  return (
    <section className="space-y-3" aria-labelledby="center-students-count">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {students.length > 0 && (
            <label className="flex min-h-[44px] items-center gap-2 text-sm font-semibold text-ink-700">
              <input type="checkbox" className="h-5 w-5" checked={allSelected} onChange={onSelectAll} /> اختيار الكل
            </label>
          )}
          <h2 id="center-students-count" className="text-sm font-semibold text-ink-800">
            {num(students.length)} طالب {selected.size > 0 && <span className="text-brand-800">· اخترت {num(selected.size)}</span>}
          </h2>
        </div>
        {selected.size > 0 && <button type="button" className="btn-soft" onClick={onPrint}><Printer size={16} aria-hidden="true" /> اطبع كارتات المختارين</button>}
      </div>

      <DataTable caption="طلاب السنتر" columns={studentColumns({ selected, onToggle, actions })} rows={students} topic="students"
        rowActions={menu} actionsLabel={(s) => `خيارات ${s.name}`} minWidth="min-w-[52rem]"
        empty={{ title: 'مفيش طلاب هنا', hint: emptyHint }} />
    </section>
  )
}
