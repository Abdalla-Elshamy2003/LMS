import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { Tag } from '../../components/ui'
import { fmtNum } from '../../lib/format'
import { DataTable, Ltr } from '../_shared'
import { BLANK_ACCOUNT } from './academy.config'
import StudentAccountForm from './StudentAccountForm'

const SHARED_HINT = 'الطالب بيدخل بحسابه اللي مشترك بيه مع مدرس تاني، وكلمة المرور بيغيّرها هو'

const COLUMNS = [
  { key: 'fullName', header: 'الطالب', primary: true, sortable: true, cell: (s) => <span className="font-semibold text-ink-900">{s.fullName}</span> },
  {
    key: 'username', header: 'اسم المستخدم',
    cell: (s) => (
      <span className="flex flex-wrap items-center gap-2">
        <Ltr>{s.username}</Ltr>
        {s.linked && <span title={SHARED_HINT}><Tag tone="brand">حساب مشترك مع مدرسين تانيين</Tag></span>}
      </span>
    ),
  },
  { key: 'courses', header: 'الكورسات', align: 'end', sortable: true, sortValue: (s) => s.courseIds.length, cell: (s) => fmtNum(s.courseIds.length) },
]

/** Student accounts of one teacher space and the courses each may open. */
export default function StudentsTab({ students, courses, busy, onSave, onRemove }) {
  const [account, setAccount] = useState(BLANK_ACCOUNT)
  const [editing, setEditing] = useState(null)
  const reset = () => { setEditing(null); setAccount(BLANK_ACCOUNT) }
  const edit = (s) => { setEditing(s.id); setAccount({ ...s, password: '' }) }
  const [ask, dialog] = useConfirm()
  const remove = (s) => ask({
    title: `تحذف حساب ${s.fullName}؟`, label: 'احذف الحساب',
    text: 'الطالب هيتشال من قائمة المستر ومش هيقدر يسجّل دخول تاني، وسجل حضوره ودرجاته هيفضل محفوظ في أرشيف المنصة.',
    onConfirm: () => onRemove(s, () => { if (editing === s.id) reset() }),
  })

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[360px_1fr]">
      {dialog}
      <StudentAccountForm account={account} setAccount={setAccount} editing={editing} courses={courses} busy={busy}
        onSubmit={() => onSave(account, editing, reset)} onCancel={reset} />
      <div className="min-w-0 space-y-3">
        <h2 className="section-title">حسابات الطلاب <span className="tabular text-sm font-normal text-ink-500">({fmtNum(students.length)})</span></h2>
        <DataTable caption="حسابات الطلاب" columns={COLUMNS} rows={students} minWidth="min-w-[460px]" actionsLabel={(s) => `خيارات حساب ${s.fullName}`}
          topic="students" empty={{ title: 'لا توجد حسابات طلاب بعد', hint: 'ابدأ بإضافة أول طالب للمستر من النموذج المجاور.' }}
          rowActions={(s) => [
            { label: 'تعديل الإتاحة', icon: Pencil, onClick: () => edit(s) },
            { label: 'حذف الحساب', icon: Trash2, danger: true, disabled: busy, onClick: () => remove(s) },
          ]} />
      </div>
    </div>
  )
}
