import { History, Pencil, Power, Printer, QrCode, RefreshCw, Trash2, Users } from 'lucide-react'
import ActionMenu from '../../components/ActionMenu'
import { EmptyState, Tag } from '../../components/ui'
import { Code, Phone } from './centerUi'
import { num } from './centerUtils'

/**
 * The students as rows that reflow: one line per student on a desk screen, a stacked block on a phone. The card and
 * the attendance are one tap away; the rarer actions sit in the row's menu.
 */
export default function StudentsList({ students, selected, onToggle, allSelected, onSelectAll, onPrint, actions, emptyHint }) {
  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          {students.length > 0 && (
            <label className="flex min-h-[44px] items-center gap-2 text-sm font-semibold text-ink-700">
              <input type="checkbox" className="h-5 w-5" checked={allSelected} onChange={onSelectAll} /> اختيار الكل
            </label>
          )}
          <h2 className="text-sm font-semibold text-ink-800">
            {num(students.length)} طالب {selected.size > 0 && <span className="text-brand-800">· اخترت {num(selected.size)}</span>}
          </h2>
        </div>
        {selected.size > 0 && <button type="button" className="btn-soft" onClick={onPrint}><Printer size={16} aria-hidden="true" /> اطبع كارتات المختارين</button>}
      </div>

      {students.length === 0 ? <EmptyState icon={Users} title="مفيش طلاب هنا" hint={emptyHint} /> : (
        <ul className="divide-y divide-ink-100">
          {students.map((s) => <StudentRow key={s.id} student={s} checked={selected.has(s.id)} onToggle={onToggle} actions={actions} />)}
        </ul>
      )}
    </section>
  )
}

function StudentRow({ student: s, checked, onToggle, actions }) {
  const phones = [s.phone, s.parentPhone].filter(Boolean)
  const menu = [
    { label: 'تعديل البيانات', icon: Pencil, onClick: () => actions.edit(s) },
    { label: s.active ? 'إيقاف' : 'تفعيل', icon: Power, onClick: () => actions.setActive(s) },
    { label: 'كارت جديد (لو ضاع)', icon: RefreshCw, onClick: () => actions.newCard(s) },
    { label: 'مسح الطالب', icon: Trash2, danger: true, onClick: () => actions.remove(s) },
  ]
  return (
    <li className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5 lg:grid-cols-[auto_minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_auto] ${s.active ? '' : 'bg-ink-50'}`}>
      <label className="grid h-11 w-8 place-items-center">
        <input type="checkbox" className="h-5 w-5" checked={checked} onChange={() => onToggle(s.id)} aria-label={`اختيار ${s.name}`} />
      </label>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">
          <span className="truncate">{s.name}</span> {!s.active && <Tag>موقوف</Tag>}
        </p>
        <p className="text-xs text-ink-600">كود <Code className="font-bold text-brand-800">{s.code}</Code></p>
      </div>
      <p className="col-start-2 min-w-0 text-xs leading-5 text-ink-600 lg:col-start-auto">
        <b className="font-semibold text-ink-800">{s.teacherName}</b> · {s.subject}<br />{s.daysLabel} · {s.timeLabel}
      </p>
      <p className="col-start-2 min-w-0 text-xs text-ink-600 lg:col-start-auto">
        {phones.length === 0 ? <span className="text-ink-400">من غير تليفون</span>
          : phones.map((phone, i) => <span key={phone + i}>{i > 0 && ' / '}<Phone value={phone} /></span>)}
      </p>
      <div className="col-start-2 flex flex-wrap items-center gap-1.5 lg:col-start-auto lg:justify-end">
        <button type="button" className="btn-ghost px-4" onClick={() => actions.card(s)}><QrCode size={16} aria-hidden="true" /> الكارت</button>
        <button type="button" className="btn-ghost px-4" onClick={() => actions.history(s)}><History size={16} aria-hidden="true" /> الحضور</button>
        <ActionMenu label={`خيارات ${s.name}`} items={menu} />
      </div>
    </li>
  )
}
