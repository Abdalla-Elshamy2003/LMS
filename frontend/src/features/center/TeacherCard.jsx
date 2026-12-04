import { Link } from 'react-router-dom'
import { Clock, MapPin, Pencil, Percent, Phone as PhoneIcon, Plus, Trash2, UserPlus, Users } from 'lucide-react'
import { Card, EmptyState, Tag } from '../../components/ui'
import { IconButton, Money, Phone } from './centerUi'
import { num, teacherInitial } from './centerUtils'

/** One teacher with their groups. A stopped teacher or group stays listed, marked in words. */
export default function TeacherCard({ teacher: t, groups, onEdit, onToggle, onRemove, onAddGroup, onEditGroup, onRemoveGroup }) {
  return (
    <Card as="article" mark ink={t.active ? 'brand' : 'ink'} padding="">
      <header className={`flex flex-wrap items-start justify-between gap-3 border-b border-ink-200 p-4 sm:p-5 ${t.active ? '' : 'bg-ink-50'}`}>
        <div className="flex min-w-0 items-center gap-3">
          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl font-display text-xl font-bold text-white ${t.active ? 'bg-brand-600' : 'bg-ink-400'}`} aria-hidden="true">
            {teacherInitial(t.name)}
          </span>
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-2 font-display text-lg font-extrabold text-ink-900">{t.name} {!t.active && <Tag>موقوف</Tag>}</h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-600">
              <span>{t.subject}</span>
              {t.phone && <span className="inline-flex items-center gap-1"><PhoneIcon size={12} aria-hidden="true" /> <Phone value={t.phone} /></span>}
              <span className="inline-flex items-center gap-1"><Percent size={12} aria-hidden="true" /> نسبة السنتر {num(t.centerPercent)}٪</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" className="btn-ghost px-4" onClick={onEdit}><Pencil size={15} aria-hidden="true" /> تعديل</button>
          <button type="button" className="btn-ghost px-4" onClick={onToggle}>{t.active ? 'إيقاف' : 'تفعيل'}</button>
          {groups.length === 0 && <IconButton label={`مسح ${t.name}`} icon={Trash2} tone="danger" onClick={onRemove} />}
        </div>
      </header>

      <div className="p-4 sm:p-5">
        {groups.length === 0 ? <EmptyState compact topic="generic" title="مفيش مجموعات لسه." /> : (
          <ul className="divide-y divide-ink-100">
            {groups.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">
                    {g.name} {g.grade && <span className="text-xs font-normal text-ink-600">· {g.grade}</span>} {!g.active && <Tag>موقوفة</Tag>}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-600">
                    <span className="inline-flex items-center gap-1"><Clock size={12} aria-hidden="true" /> {g.daysLabel} · {g.timeLabel}</span>
                    {g.room && <span className="inline-flex items-center gap-1"><MapPin size={12} aria-hidden="true" /> {g.room}</span>}
                    <span className="font-semibold text-brand-800"><Money value={g.sessionPrice} /> الحصة</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <Link to={`/app/center/students?group=${g.id}`} className="btn-ghost px-4"><Users size={15} aria-hidden="true" /> {num(g.students)} طالب</Link>
                  <Link to={`/app/center/students?group=${g.id}&add=1`} className="btn-soft px-4"><UserPlus size={15} aria-hidden="true" /> طلاب</Link>
                  <IconButton label={`تعديل مجموعة ${g.name}`} icon={Pencil} onClick={() => onEditGroup(g)} />
                  {g.students === 0 && <IconButton label={`مسح مجموعة ${g.name}`} icon={Trash2} tone="danger" onClick={() => onRemoveGroup(g)} />}
                </div>
              </li>
            ))}
          </ul>
        )}
        {t.active && <button type="button" className="btn-soft mt-4 w-full" onClick={onAddGroup}><Plus size={16} aria-hidden="true" /> مجموعة جديدة</button>}
      </div>
    </Card>
  )
}
