import { Download, Files } from 'lucide-react'
import { EmptyState } from '../../components/ui'
import { fmtDate } from '../../lib/format'
import { attachments, mediaUrl } from './lessonMedia'

export default function LessonFiles({ materials, staff }) {
  const files = attachments(materials)
  if (!files.length) return (
    <EmptyState compact topic="courses" title="لا توجد ملفات لهذا الدرس بعد"
      hint={staff ? 'أضف مذكرة PDF أو عرضاً أو صوراً من زر فيديو / ملف جديد.' : 'ستظهر مرفقات المدرس هنا عند إضافتها.'} />
  )
  return (
    <ul className="space-y-3">
      {files.map((m) => {
        const href = mediaUrl(m)
        return (
          <li key={m.id}>
            <a href={href || undefined} aria-disabled={!href} target="_blank" rel="noreferrer"
              className={`flex items-center gap-3 rounded-2xl border border-ink-200 p-4 transition ${href ? 'hover:border-brand-300 hover:bg-brand-50' : 'opacity-70'}`}>
              <span className="rounded-xl bg-brand-50 p-3 text-brand-700"><Files size={21} aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <b className="block text-sm text-ink-900">{m.title}</b>
                <span className="text-xs text-ink-500">
                  {href ? m.description || m.type : 'بانتظار رفع الملف من المدرس'}
                  {m.createdAt && ` · رُفع بتاريخ ${fmtDate(m.createdAt)}`}
                </span>
              </span>
              {href && <Download size={17} className="shrink-0 text-brand-600" aria-hidden="true" />}
            </a>
          </li>
        )
      })}
    </ul>
  )
}
