import { GraduationCap } from 'lucide-react'
import { Avatar } from '../../components/ui'
import { DataTable, Ltr } from '../_shared'
import { BlockStatus, BlockToggle } from './BlockParts'
import { blockTarget } from './blocks.config'

/** Every teacher space: head office blocks one (its assistants stop too) or lifts the block. */
export default function TeachersTable({ teachers, onLift, onBlock, pending }) {
  const columns = [
    {
      key: 'name', header: 'المدرس', sortable: true, cell: (t) => (
        <div className="flex items-center gap-3">
          <Avatar name={t.name} src={t.photoUrl} size={40} />
          <div><p className="font-semibold text-ink-900">{t.name}</p><p className="text-xs text-ink-600">{t.subject} · <Ltr>{t.username}</Ltr></p></div>
        </div>
      ),
    },
    {
      key: 'blocked', header: 'الحالة', cell: (t) => (
        <div className="max-w-md whitespace-normal">
          <BlockStatus blocked={t.blocked} />
          {t.blocked && <p className="mt-1 text-xs font-semibold text-rose-800">السبب: {t.reason}</p>}
        </div>
      ),
    },
    {
      key: 'action', header: 'إجراء', cell: (t) => (
        <BlockToggle blocked={t.blocked} name={t.name} pending={pending}
          onLift={() => onLift({ kind: 'TEACHER', academyId: t.academyId, name: t.name })} onBlock={() => onBlock(blockTarget.teacher(t))} />
      ),
    },
  ]
  return <DataTable caption="المدرسين" columns={columns} rows={teachers} rowKey={(t) => t.academyId} empty={{ icon: GraduationCap, title: 'لسه مفيش مدرسين' }} />
}
