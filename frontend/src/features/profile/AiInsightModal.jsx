import { ThumbsUp, TrendingDown, Lightbulb, Sparkles } from 'lucide-react'
import { useResource } from '../../hooks/useResource'
import { ErrorState, Modal, Spinner } from '../../components/ui'

const GROUPS = [
  { key: 'strengths', title: 'نقاط القوة', icon: ThumbsUp, tint: 'bg-emerald-50 text-emerald-700' },
  { key: 'weaknesses', title: 'نقاط تحتاج تحسين', icon: TrendingDown, tint: 'bg-amber-50 text-amber-700' },
  { key: 'recommendations', title: 'توصيات', icon: Lightbulb, tint: 'bg-brand-50 text-brand-700' },
]

function InsightGroup({ icon: Icon, title, tint, items }) {
  if (!items || items.length === 0) return null
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <span className={`grid h-8 w-8 place-items-center rounded-xl ${tint}`}><Icon size={16} aria-hidden="true" /></span>
        <h3 className="font-display font-bold text-ink-900">{title}</h3>
      </div>
      <ul className="list-disc space-y-1.5 ps-5 text-sm text-ink-700 marker:text-ink-300">
        {items.map((it, i) => <li key={i}>{it}</li>)}
      </ul>
    </div>
  )
}

/** The generated reading of one student's record. Loads when opened. */
export default function AiInsightModal({ studentId, studentName, onClose }) {
  const insight = useResource(`/students/${studentId}/ai-insight`)
  return (
    <Modal open onClose={onClose} title={`تحليل الأداء بالذكاء الاصطناعي — ${studentName}`} icon={Sparkles} tone="grape" wide>
      {insight.loading ? (
        <div className="flex flex-col items-center gap-3 py-10">
          <Spinner className="h-8 w-8" />
          <p className="muted">جارٍ تحليل بيانات الطالب...</p>
        </div>
      ) : insight.error || !insight.data ? (
        <ErrorState message={insight.error || 'تعذّر توليد التحليل'} onRetry={insight.reload} />
      ) : (
        <div className="space-y-4">
          {GROUPS.map((g) => <InsightGroup key={g.key} icon={g.icon} title={g.title} tint={g.tint} items={insight.data[g.key]} />)}
          <p className="text-center text-[11px] text-ink-500">تحليل تلقائي بالذكاء الاصطناعي بناءً على بيانات الطالب الفعلية — للاسترشاد وليس بديلاً عن تقييم المدرّس.</p>
        </div>
      )}
    </Modal>
  )
}
