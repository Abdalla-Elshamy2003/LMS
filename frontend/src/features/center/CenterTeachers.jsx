import { useCallback, useState } from 'react'
import { Plus } from 'lucide-react'
import PageHero from '../../components/shell/PageHero'
import api from '../../lib/api'
import { useResource } from '../../hooks/useResource'
import { EmptyState, Resource, SkeletonList } from '../../components/ui'
import { useCenterGroups } from './centerData'
import { ActionNotice } from './centerUi'
import GroupModal from './GroupModal'
import TeacherCard from './TeacherCard'
import TeacherModal from './TeacherModal'
import { useConfirm } from '../_shared/useConfirm'
import { useDeskAction } from './useDeskAction'
import TeacherLimitNotice from '../platform-subscriptions/components/TeacherLimitNotice'
import { usePlatformSubscription } from '../platform-subscriptions/PlatformSubscriptionContext'

/** The center's teachers, each with their groups: the days and hour a group meets, its fee, its room and its students. */
export default function CenterTeachers() {
  const teachers = useResource('/center/teachers')
  const groups = useCenterGroups()
  const limits = useResource('/center/me/limits')
  const { subscription } = usePlatformSubscription()
  const [editing, setEditing] = useState(null) // teacher being added/edited: {} for new
  const [groupEdit, setGroupEdit] = useState(null) // { teacher, group? }
  const reloadTeachers = teachers.reload, reloadGroups = groups.reload, reloadLimits = limits.reload
  const reload = useCallback(() => Promise.all([reloadTeachers(), reloadGroups(), reloadLimits()]), [reloadTeachers, reloadGroups, reloadLimits])
  const desk = useDeskAction(reload)

  const toggle = (t) => desk.run({
    call: () => api.put(`/center/teachers/${t.id}`, { ...t, active: !t.active }),
    ok: t.active ? `اتوقف ${t.name}` : `اتفعّل ${t.name}`, fail: 'تعذّر الحفظ',
  })
  const [ask, dialog] = useConfirm()
  const remove = (t) => ask({ title: `تمسح ${t.name}؟`, label: 'امسح المدرس',
    onConfirm: () => desk.run({ call: () => api.delete(`/center/teachers/${t.id}`), ok: `اتمسح ${t.name}`, fail: 'تعذّر المسح' }) })
  const removeGroup = (g) => ask({ title: `تمسح مجموعة «${g.name}»؟`, label: 'امسح المجموعة',
    onConfirm: () => desk.run({ call: () => api.delete(`/center/groups/${g.id}`), ok: 'اتمسحت المجموعة', fail: 'تعذّر المسح' }) })
  const saved = async (close, message) => { close(null); await reload(); desk.say(message) }

  return (
    <div className="space-y-5">
      {dialog}
      <PageHero description="كل مدرس ليه مجموعاته. المجموعة هي الحصة: الأيام والساعة وسعر الحصة — وده اللي بيتطبع على كارت كل طالب فيها."
        actions={<button type="button" className="btn-primary" onClick={() => setEditing({})}><Plus size={18} aria-hidden="true" /> مدرس جديد</button>} />
      {/* Design 14, teacher-seat warning: renders nothing while there is room, or for a plan with no limit. */}
      <TeacherLimitNotice seats={limits.data?.teacherSeats} plan={subscription?.plan} />
      <ActionNotice notice={desk.notice} />

      <Resource resource={teachers} skeleton={<SkeletonList rows={3} className="h-40" />}
        empty={(
          <div className="card">
            <EmptyState topic="generic" title="لسه مفيش مدرسين" hint="ضيف أول مدرس، وبعدين اعمله مجموعاته"
              action={<button type="button" className="btn-primary" onClick={() => setEditing({})}><Plus size={18} aria-hidden="true" /> مدرس جديد</button>} />
          </div>
        )}>
        {(list) => (
          <div className="grid items-start gap-5 xl:grid-cols-2">
            {list.map((t) => (
              <TeacherCard key={t.id} teacher={t} groups={(groups.data || []).filter((g) => g.teacherId === t.id)}
                onEdit={() => setEditing(t)} onToggle={() => toggle(t)} onRemove={() => remove(t)}
                onAddGroup={() => setGroupEdit({ teacher: t })} onEditGroup={(g) => setGroupEdit({ teacher: t, group: g })} onRemoveGroup={removeGroup} />
            ))}
          </div>
        )}
      </Resource>

      {editing && <TeacherModal teacher={editing} onClose={() => setEditing(null)} onSaved={(msg) => saved(setEditing, msg)} />}
      {groupEdit && <GroupModal teacher={groupEdit.teacher} group={groupEdit.group} onClose={() => setGroupEdit(null)} onSaved={(msg) => saved(setGroupEdit, msg)} />}
    </div>
  )
}
