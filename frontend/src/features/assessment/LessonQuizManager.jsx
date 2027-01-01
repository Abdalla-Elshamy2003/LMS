import { useState } from 'react'
import { CheckCircle2, Clock, ListChecks, ListPlus, Plus, Search, Trash2 } from 'lucide-react'
import api from '../../lib/api'
import { EmptyState, ErrorState, Field, Modal, Resource, SkeletonList } from '../../components/ui'
import { useAction, useResource } from '../../hooks/useResource'
import { ConfirmDelete } from '../course/CourseModals'
import { Notice, Pagination, PendingButton, useDebounced } from '../_shared'
import { clock, parseClock } from './lessonQuiz.config'

/** Teacher side: pin bank questions to moments in the video, or leave them for the end of the lesson. */
export default function LessonQuizManager({ lessonId, videoRef, pausable }) {
  const rows = useResource(lessonId ? `/courses/lessons/${lessonId}/checkpoints` : null)
  const [picker, setPicker] = useState(false)
  const [removing, setRemoving] = useState(null)
  if (!lessonId) return null

  return (
    <section className="card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-2 font-extrabold"><ListChecks size={18} className="text-brand-600" aria-hidden="true" /> أسئلة الدرس</h3>
        <button type="button" className="btn-primary" onClick={() => setPicker(true)}><Plus size={16} aria-hidden="true" /> أضف سؤالاً</button>
      </div>
      <p className="mb-4 text-xs leading-6 text-ink-500">
        {pausable
          ? 'الفيديو يقف عند التوقيت المحدد ويسأل الطالب، ولا يكمل إلا بعد ما يجاوب. الأسئلة بدون توقيت بتتجمّع في اختبار قصير آخر الدرس.'
          : 'الطالب بيلاقي الأسئلة دي تحت الدرس ويجاوبها بعد ما يخلّص. الأسئلة عند ثانية معيّنة محتاجة فيديو مرفوع على المنصة — فيديوهات يوتيوب وفيميو والمشفّرة مشغّلها مش عندنا فمش بنقدر نوقفها.'}
      </p>
      <Resource resource={rows} skeleton={<SkeletonList rows={2} className="h-16" />}
        empty={<EmptyState compact topic="exams" title="لا توجد أسئلة على هذا الدرس بعد." />}>
        {(list) => (
          <ul className="space-y-2">
            {list.map((c) => (
              <li key={c.id} className="flex items-start gap-3 rounded-xl border border-ink-100 p-3">
                <span className="chip shrink-0 bg-brand-50 text-brand-700"><Clock size={13} aria-hidden="true" /> {pausable ? clock(c.atSeconds) : 'بعد الدرس'}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold leading-7">{c.stem}</p>
                  <p className="mt-0.5 text-xs text-ink-500">{c.answered} إجابة · {c.correctCount} صحيحة</p>
                </div>
                <button type="button" aria-label={`حذف السؤال: ${c.stem}`} onClick={() => setRemoving(c)}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-500 transition hover:bg-rose-50 hover:text-rose-700"><Trash2 size={15} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        )}
      </Resource>
      {picker && <CheckpointPicker lessonId={lessonId} videoRef={videoRef} pausable={pausable} onClose={() => setPicker(false)}
        onSaved={() => { setPicker(false); rows.reload() }} />}
      {removing && <ConfirmDelete title="حذف السؤال من الدرس" onClose={() => setRemoving(null)}
        warning={`السؤال هيتشال من الدرس${removing.answered ? ` ومعاه إجابات ${removing.answered} طالب` : ''}، وهيفضل موجود في بنك الأسئلة.`}
        onConfirm={async () => { await api.delete(`/courses/checkpoints/${removing.id}`); setRemoving(null); rows.reload() }} />}
    </section>
  )
}

function CheckpointPicker({ lessonId, videoRef, pausable, onClose, onSaved }) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState(null)
  const [at, setAt] = useState('')
  const [invalid, setInvalid] = useState('')
  const bank = useResource('/exams/questions', { params: { q: useDebounced(q), page, size: 10 } })
  const add = useAction((body) => api.post(`/courses/lessons/${lessonId}/checkpoints`, body), { onSuccess: onSaved })
  const save = () => {
    const atSeconds = pausable ? parseClock(at) : null
    if (!selected) return setInvalid('اختر سؤالاً أولاً')
    if (Number.isNaN(atSeconds)) return setInvalid('اكتب التوقيت بالدقيقة والثانية، زي 3:20')
    setInvalid('')
    add.run({ questionId: selected.id, atSeconds })
  }

  return (
    <Modal open onClose={onClose} icon={ListPlus} title="أضف سؤالاً على الدرس" wide
      footer={<><PendingButton type="button" pending={add.pending} onClick={save}>إضافة</PendingButton><button type="button" className="btn-ghost" onClick={onClose}>إلغاء</button></>}>
      <div className="space-y-4">
        <label className="relative block"><Search size={15} className="absolute start-3 top-3 text-ink-400" aria-hidden="true" />
          <input type="search" aria-label="ابحث في بنك الأسئلة" className="input ps-9" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} placeholder="ابحث في بنك الأسئلة..." /></label>
        {bank.error ? <ErrorState message={bank.error} onRetry={bank.reload} /> : !bank.data ? <SkeletonList rows={4} className="h-14" />
          : bank.data.content.length === 0 ? <EmptyState compact topic="exams" title="لا توجد أسئلة" hint="أضف أسئلة للبنك من صفحة الامتحانات أولاً." />
            : (
              <ul className="space-y-2">
                {bank.data.content.map((qn) => {
                  const on = selected?.id === qn.id, essay = qn.type === 'ESSAY'
                  return (
                    <li key={qn.id}>
                      <button type="button" aria-pressed={on} disabled={essay} onClick={() => setSelected(qn)}
                        className={`flex min-h-[44px] w-full items-center gap-2 rounded-xl border p-2.5 text-start disabled:opacity-60 ${on ? 'border-brand-400 bg-brand-50' : 'border-ink-100 hover:bg-ink-50'}`}>
                        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{qn.stem}</span>
                          <span className="text-xs text-ink-500">{essay ? 'مقالي — محتاج تصحيح منك، فمكانه الامتحان' : `${qn.subject || '—'} · ${qn.points} درجة`}</span></span>
                        {on && <CheckCircle2 size={16} className="shrink-0 text-brand-600" aria-hidden="true" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
        {bank.data?.totalPages > 1 && <Pagination page={page} totalPages={bank.data.totalPages} onChange={setPage} summary={`${bank.data.totalElements} سؤال`} />}
        {pausable ? (
          <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
            <Field label="توقيت السؤال (د:ث)" hint="سيبه فاضي لو عايزه ضمن اختبار نهاية الدرس">
              {(p) => <input {...p} className="input" inputMode="numeric" value={at} onChange={(e) => setAt(e.target.value)} placeholder="مثال: 3:20" />}
            </Field>
            <button type="button" className="btn-soft" onClick={() => { const v = videoRef?.current; if (v) setAt(clock(Math.floor(v.currentTime))) }}>
              <Clock size={15} aria-hidden="true" /> التوقيت الحالي
            </button>
          </div>
        ) : <Notice>السؤال هيظهر للطالب تحت الدرس بعد ما يخلّصه. لو عايز تسأله عند ثانية معيّنة، ارفع الفيديو على المنصة بدل الرابط.</Notice>}
        <Notice tone="danger">{invalid || add.error}</Notice>
      </div>
    </Modal>
  )
}
