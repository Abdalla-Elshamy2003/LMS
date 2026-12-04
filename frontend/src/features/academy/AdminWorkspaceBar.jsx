import { ArrowUpLeft } from 'lucide-react'

/** Admin only: step into the teacher's own workspace, or make this page the site's home page. */
export default function AdminWorkspaceBar({ form, busy, onEnter, onSetHome }) {
  return (
    <div className="card flex flex-wrap items-center gap-4 p-5">
      <div className="min-w-[220px] flex-1">
        <h2 className="section-title">إدارة محتوى {form.name}</h2>
        <p className="mt-1 text-sm text-ink-500">افتح مساحة المدرس لإضافة الكورسات والدروس وإدارة الجدول والمدفوعات الخاصة به.</p>
      </div>
      {!form.defaultHome && <button type="button" disabled={busy} className="btn-ghost" onClick={onSetHome}>تعيين كصفحة رئيسية</button>}
      <button type="button" onClick={onEnter} className="btn-soft">فتح مساحة المستر<ArrowUpLeft size={17} aria-hidden="true" /></button>
    </div>
  )
}
