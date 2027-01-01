import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, KeyRound, Pencil, Plus, Users } from 'lucide-react'
import { fmtNum } from '../../lib/format'
import { Avatar, Tag } from '../../components/ui'
import { DataTable, FilterBar, Money } from '../_shared'
import { bundleTodo } from './bundleRules'

const LINK = 'inline-flex min-h-[44px] items-center font-semibold text-brand-700 underline-offset-4 hover:underline'
const SHOWN_FACES = 4

function Teachers({ members }) {
  const rest = members.length - SHOWN_FACES
  return (
    <div className="flex items-center gap-2">
      <span className="flex -space-x-2 space-x-reverse">
        {members.slice(0, SHOWN_FACES).map((m, i) => <Avatar key={i} name={m.displayName || m.teacherName || m.subject} src={m.photoUrl || m.teacherPhotoUrl} size={32} className="ring-2 ring-white" />)}
      </span>
      <span className="text-sm text-ink-700">{fmtNum(members.length)}{rest > 0 && <span className="sr-only"> مدرسين</span>}</span>
    </div>
  )
}

/** Every package in one table: what it costs, what sells, and the next thing it needs. Counts open their own section. */
export default function BundleList({ bundles, unsaved, hrefOf, onOpen, onNew }) {
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const rows = needle ? bundles.filter((b) => `${b.name} ${b.slug} ${b.members.map((m) => `${m.displayName} ${m.teacherName} ${m.subject}`).join(' ')}`.toLowerCase().includes(needle)) : bundles

  const columns = [
    {
      key: 'name', header: 'الباقة', primary: true, sortable: true,
      cell: (b) => (
        <div>
          <Link to={hrefOf(b)} className={`${LINK} !min-h-0 font-display text-base text-ink-900`}>{b.name}</Link>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Tag tone={b.published ? 'success' : 'neutral'}>{b.published ? 'ظاهرة للزوار' : 'مخفية'}</Tag>
            {unsaved.includes(String(b.id)) && <Tag tone="warning">تعديلات مش محفوظة</Tag>}
          </div>
        </div>
      ),
    },
    { key: 'price', header: 'السعر', sortable: true, cell: (b) => (Number(b.price) > 0 ? <Money value={b.price} className="font-semibold text-ink-900" /> : <span className="text-ink-600">مش للبيع</span>) },
    { key: 'members', header: 'المدرسين', cell: (b) => <Teachers members={b.members} /> },
    { key: 'unusedCodes', header: 'أكواد متاحة', sortable: true, cell: (b) => <Link to={hrefOf(b, 'codes')} className={LINK} aria-label={`${fmtNum(b.unusedCodes)} كود متاح في ${b.name}`}>{fmtNum(b.unusedCodes)} كود</Link> },
    { key: 'subscribers', header: 'مشتركين', sortable: true, cell: (b) => <Link to={hrefOf(b, 'subscribers')} className={LINK} aria-label={`${fmtNum(b.subscribers)} مشترك في ${b.name}`}>{fmtNum(b.subscribers)} طالب</Link> },
    {
      key: 'todo', header: 'ناقصها', className: 'max-w-[13rem]',
      cell: (b) => { const [next] = bundleTodo(b); return next ? <Link to={hrefOf(b, next.section)} className="text-sm text-amber-800 underline-offset-4 hover:underline">{next.text}</Link> : <Tag tone="success">جاهزة للبيع</Tag> },
    },
  ]

  return (
    <div className="space-y-4">
      {bundles.length > 5 && <FilterBar search={{ value: q, onChange: setQ, placeholder: 'ابحث باسم الباقة أو مدرس أو مادة' }} />}
      <DataTable caption="باقات المدرسين" columns={columns} rows={rows} maxHeight={null} minWidth="min-w-[820px]"
        empty={needle
          ? { topic: 'search', title: 'مفيش باقة بالاسم ده', hint: 'جرّب اسم مدرس أو مادة' }
          : { topic: 'courses', title: 'لسه مفيش باقات', hint: 'اجمع كام مدرس في باقة بسعر واحد، والطالب يشترك فيهم كلهم مرة واحدة.', action: <button type="button" className="btn-primary" onClick={onNew}><Plus size={17} aria-hidden="true" />اعمل أول باقة</button> }}
        rowActions={(b) => [
          { label: 'تعديل الباقة', icon: Pencil, onClick: () => onOpen(b) },
          { label: 'الأكواد', icon: KeyRound, onClick: () => onOpen(b, 'codes') },
          { label: 'المشتركين', icon: Users, onClick: () => onOpen(b, 'subscribers') },
          { label: 'شوف صفحتها', icon: ExternalLink, hidden: !b.published, onClick: () => window.open(`/packages/${b.slug}`, '_blank', 'noopener') },
        ]} />
      <p className="text-sm text-ink-600">الباقات بتظهر للزوار بنفس الترتيب ده. تقدر تغيّر رقم الترتيب من بيانات الباقة.</p>
    </div>
  )
}
