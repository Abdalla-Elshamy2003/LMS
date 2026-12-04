import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'

/** Staff tool: ask for an AI summary of the lesson, optionally from pasted notes. */
function SummaryTools({ lesson, onReload, onNotice }) {
  const [summarizing, setSummarizing] = useState(false)
  const [notes, setNotes] = useState('')
  const [showNotes, setShowNotes] = useState(false)
  const summarize = async () => {
    setSummarizing(true); onNotice('')
    try {
      await api.post(`/courses/lessons/${lesson.id}/summary`, { notes })
      setShowNotes(false); setNotes('')
      await onReload()
      onNotice('تم توليد ملخص الدرس وحفظه — الطلاب هيشوفوه تحت الفيديو.')
    } catch (e) {
      onNotice(apiErrorMessage(e, 'تعذّر توليد الملخص'))
    } finally { setSummarizing(false) }
  }
  return (
    <div className="mt-4 rounded-2xl border border-dashed border-ink-300 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-soft" disabled={summarizing} onClick={summarize}>
          <Sparkles size={16} aria-hidden="true" /> {summarizing ? 'جارٍ التلخيص…' : lesson.aiSummary ? 'أعد توليد الملخص' : 'لخّص الدرس بالذكاء الاصطناعي'}
        </button>
        <button type="button" className="btn-ghost" aria-expanded={showNotes} onClick={() => setShowNotes(!showNotes)}>
          {showNotes ? 'إخفاء الملاحظات' : 'أضف نص الشرح أو ملاحظاتك'}
        </button>
      </div>
      {showNotes && (
        <textarea dir="auto" className="input mt-3" rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="نص الشرح أو ملاحظاتك"
          placeholder="الصق هنا نص الشرح أو النقاط اللي اتشرحت في الفيديو — كل ما تدّي تفاصيل أكتر، الملخص يطلع أدق." />
      )}
    </div>
  )
}

export default function LessonAbout({ lesson, course, staff, nextLesson, onOpenLesson, onReload, onNotice }) {
  return (
    <>
      {lesson.aiSummary && (
        <div className="mb-4 rounded-2xl border border-brand-100 bg-brand-50 p-4">
          <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-brand-800"><Sparkles size={15} aria-hidden="true" /> ملخص الدرس</h4>
          <p className="whitespace-pre-wrap text-sm leading-8 text-ink-700">{lesson.aiSummary}</p>
        </div>
      )}
      <p className="max-w-[70ch] whitespace-pre-wrap text-sm leading-8 text-ink-700">
        {lesson.contentText || course.description || 'تابع فيديو الدرس، وراجع الملفات المرفقة لتثبيت المعلومة.'}
      </p>
      {staff && <SummaryTools lesson={lesson} onReload={onReload} onNotice={onNotice} />}
      <div className="mt-5 flex flex-wrap gap-2">
        <Link to="/app/homework" className="btn-ghost">الواجبات</Link>
        <Link to="/app/exams" className="btn-ghost">الاختبارات</Link>
        {nextLesson && <button type="button" className="btn-soft" onClick={() => onOpenLesson(nextLesson)}>الدرس التالي</button>}
      </div>
    </>
  )
}
