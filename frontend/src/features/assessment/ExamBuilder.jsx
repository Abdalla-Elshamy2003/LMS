import { useState } from 'react'
import { Wand2, Database, FileUp, CheckCircle2, ShieldCheck, CalendarClock, Eye, Info, FileQuestion } from 'lucide-react'
import api, { fileUrl } from '../../lib/api'
import { Modal, PageLoader, Spinner } from '../../components/ui'
import { toLocalInput } from '../../lib/csv'
import { TYPES } from './QuestionEditor'
import { apiErrorMessage } from '../../lib/apiError'
import { CourseSelect } from '../_shared'
import ExamQuestionPicker, { DIFF } from './ExamQuestionPicker'
import { contentError, detailsError, examBody, examPatch, scheduleError } from './examDraft'

const STEPS = [['details', 'التفاصيل'], ['content', 'الأسئلة'], ['settings', 'الحماية والمواعيد'], ['review', 'مراجعة ونشر']]

/**
 * Four-step exam wizard (details → content → security & schedule & review policy → publish).
 * Works for a new exam or an existing one (`existing` = ExamDetail); the server freezes attempt-affecting
 * settings once students started, and the UI mirrors that.
 */
export default function ExamBuilder({ courses, existing, onClose, onSaved }) {
  const [step, setStep] = useState('details')
  const [mode, setMode] = useState(existing ? (existing.summary.pdfKey ? 'pdf' : 'manual') : 'auto')
  const [form, setForm] = useState(() => existing ? { title: existing.summary.title, courseId: String(existing.summary.courseId || ''), description: existing.description || '', durationMinutes: existing.summary.durationMinutes, passPercent: existing.summary.passPercent, shuffleQuestions: existing.shuffleQuestions, shuffleOptions: existing.shuffleOptions, fullscreen: existing.fullscreen, disableCopy: existing.disableCopy, detectTabSwitch: existing.detectTabSwitch, startAt: toLocalInput(existing.startAt), endAt: toLocalInput(existing.endAt), showResults: existing.showResults || 'AFTER_SUBMIT', showCorrectAnswers: existing.showCorrectAnswers !== false, subject: '', easy: 3, medium: 4, hard: 2 }
    : { title: '', courseId: courses.length === 1 ? String(courses[0].id) : '', description: '', durationMinutes: 45, passPercent: 50, shuffleQuestions: true, shuffleOptions: true, fullscreen: false, disableCopy: true, detectTabSwitch: true, startAt: '', endAt: '', showResults: 'AFTER_SUBMIT', showCorrectAnswers: true, subject: '', easy: 3, medium: 4, hard: 2 })
  const [selected, setSelected] = useState(() => existing ? existing.questions.map((q, i) => ({ ...q, pointsOverride: existing.pointsOverrides?.[i] ?? null })) : [])
  const [pdfFile, setPdfFile] = useState(null), [uploadedPdf, setUploadedPdf] = useState(existing?.summary.pdfKey || null)
  const [examId, setExamId] = useState(existing?.summary.id || null), [detail, setDetail] = useState(existing || null)
  const [saving, setSaving] = useState(false), [err, setErr] = useState('')
  const frozen = !!existing && existing.summary.attempts > 0
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))
  const toggle = k => setForm(f => ({ ...f, [k]: !f[k] }))
  const total = selected.reduce((n, q) => n + (q.pointsOverride ?? q.points), 0)

  const next = async () => {
    setErr('')
    const i = STEPS.findIndex(([k]) => k === step)
    if (step === 'details') { const e = detailsError(form, { frozen }); if (e) { setErr(e); return } }
    if (step === 'content') { const e = contentError(mode, form, { selected, hasPdf: !!(pdfFile || uploadedPdf) }); if (e) { setErr(e); return } }
    if (step === 'settings') { const e = scheduleError(form, { isNew: !existing }); if (e) { setErr(e); return } await persist(); return }
    setStep(STEPS[i + 1][0])
  }
  const uploadPaper = async () => {
    if (!pdfFile) return uploadedPdf
    const fd = new FormData(); fd.append('file', pdfFile); fd.append('folder', 'exams')
    const key = (await api.post('/files/upload', fd)).data.fileKey
    setUploadedPdf(key); setPdfFile(null)
    return key
  }
  /**
   * Saves the exam, then shows what the server now holds. The first save creates it; coming back from the review and
   * saving again changes that same exam, whatever the teacher changed, the way of building it included.
   */
  const persist = async () => {
    setSaving(true); setErr('')
    try {
      let id = examId
      if (mode === 'auto') {
        const r = await api.post('/exams/auto-generate', { ...examBody(form), examId: id, subject: form.subject || null, easy: Number(form.easy), medium: Number(form.medium), hard: Number(form.hard) })
        id = r.data.summary.id; setExamId(id)
      } else {
        const pdfKey = mode === 'pdf' ? (frozen ? uploadedPdf : await uploadPaper()) : null
        if (id) await api.put(`/exams/${id}`, examPatch(form, { frozen, pdfKey, savedPdfKey: detail?.summary.pdfKey }))
        else { id = (await api.post('/exams', { ...examBody(form), pdfKey })).data.summary.id; setExamId(id) }
        // An older paper exam may also hold questions: those are left as they are.
        if (!frozen && (mode === 'manual' || !existing)) await syncQuestions(id, mode === 'manual' ? selected : [])
      }
      const { data } = await api.get(`/exams/${id}`); setDetail(data); setStep('review')
    } catch (e) { setErr(apiErrorMessage(e, 'تعذّر حفظ الامتحان')) } finally { setSaving(false) }
  }
  const syncQuestions = async (id, wanted) => {
    const { data } = await api.get(`/exams/${id}`)
    const current = data.questions.map((q, i) => ({ id: q.id, pointsOverride: data.pointsOverrides?.[i] ?? null }))
    for (const c of current) if (!wanted.some(s => s.id === c.id)) await api.delete(`/exams/${id}/questions/${c.id}`)
    for (const s of wanted) {
      const c = current.find(x => x.id === s.id)
      if (!c) await api.post(`/exams/${id}/questions`, { questionId: s.id, pointsOverride: s.pointsOverride ?? null })
      else if ((c.pointsOverride ?? null) !== (s.pointsOverride ?? null)) await api.patch(`/exams/${id}/questions/${s.id}`, { pointsOverride: s.pointsOverride ?? null })
    }
    if (wanted.length) await api.put(`/exams/${id}/questions/order`, { questionIds: wanted.map(s => s.id) })
  }
  const publish = async () => { setSaving(true); setErr(''); try { await api.post(`/exams/${examId}/publish`); onSaved() } catch (e) { setErr(apiErrorMessage(e, 'تعذّر النشر؛ المسودة محفوظة ويمكنك المحاولة مرة أخرى')) } finally { setSaving(false) } }

  // A draft saved on the way stays after closing, so the list has to show it.
  const close = () => { if (!saving) examId && !existing ? onSaved() : onClose() }

  const footer = <>
    {step === 'review' ? <div className="flex gap-2">{detail?.summary.status === 'DRAFT' && <button disabled={saving} onClick={publish} className="btn-primary">{saving ? <Spinner className="h-5 w-5 border-white/40 border-t-white" /> : <><CheckCircle2 size={16} /> نشر الامتحان الآن</>}</button>}<button disabled={saving} onClick={onSaved} className={detail?.summary.status === 'DRAFT' ? 'btn-ghost' : 'btn-primary'}>{detail?.summary.status === 'DRAFT' ? 'احتفظ به كمسودة' : 'تم'}</button></div>
    : <button className="btn-primary" disabled={saving} onClick={next}>{saving ? 'جارٍ الحفظ...' : step === 'settings' ? (examId ? 'حفظ التعديلات ومراجعة' : 'إنشاء ومراجعة') : 'التالي'}</button>}
    <button className="btn-ghost ms-auto" disabled={saving} onClick={() => { const i = STEPS.findIndex(([k]) => k === step); if (i === 0) close(); else setStep(STEPS[i - 1][0]) }}>{step === 'details' ? 'إلغاء' : 'رجوع'}</button>
  </>
  return <Modal open onClose={close} icon={FileQuestion} title={existing ? `تعديل · ${existing.summary.title}` : 'امتحان جديد'} size="lg" footer={footer}>
    <ol className="mb-5 grid grid-cols-4 gap-1 text-center text-[11px] font-bold sm:text-xs">{STEPS.map(([k, v], i) => { const idx = STEPS.findIndex(([s]) => s === step); return <li key={k} className={`rounded-xl py-2 ${i === idx ? 'bg-brand-600 text-white' : i < idx ? 'bg-emerald-50 text-emerald-700' : 'bg-ink-100 text-ink-400'}`}>{i + 1}. {v}</li> })}</ol>
    {frozen && <p className="mb-4 flex gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-6 text-amber-800"><Info size={16} className="mt-1 shrink-0" /> بدأ {existing.summary.attempts} طالب هذا الامتحان. يمكنك تعديل العنوان والتعليمات ونسبة النجاح وموعد الإغلاق وسياسة عرض النتائج فقط؛ الأسئلة والمدة وإعدادات الحماية مجمّدة.</p>}

    {step === 'details' && <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label">عنوان الامتحان</label><input aria-label="عنوان الامتحان" dir="auto" className="input" value={form.title} onChange={set('title')} placeholder="امتحان الوحدة الثالثة" /></div>
        <CourseSelect courses={existing?.summary.courseId && !courses.some(c => String(c.id) === form.courseId) ? [...courses, { id: form.courseId, title: existing.summary.courseTitle || 'كورس الامتحان' }] : courses}
          value={form.courseId} onChange={courseId => setForm(f => ({ ...f, courseId }))} allLabel="— اختر الكورس —" disabled={frozen || !!existing?.summary.courseId} />
      </div>
      <div><label className="label">تعليمات للطالب (تظهر قبل البدء)</label><textarea aria-label="تعليمات للطالب (تظهر قبل البدء)" dir="auto" className="input" rows={3} value={form.description} onChange={set('description')} placeholder="مثال: الامتحان 20 سؤالاً، الآلة الحاسبة غير مسموحة، أجب عن كل الأسئلة." /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">المدة (دقيقة)</label><input aria-label="المدة (دقيقة)" type="number" min="1" max="600" className="input" value={form.durationMinutes} onChange={set('durationMinutes')} disabled={frozen} /></div>
        <div><label className="label">نسبة النجاح (٪)</label><input aria-label="نسبة النجاح (٪)" type="number" min="0" max="100" className="input" value={form.passPercent} onChange={set('passPercent')} /></div>
      </div>
    </div>}

    {step === 'content' && <div className="space-y-4">
      {!existing && <div className="grid grid-cols-3 gap-2">{[['auto', 'توليد من البنك', Wand2, 'اختر مزيج الصعوبة والمنصة تختار عشوائياً'], ['manual', 'اختيار يدوي', Database, 'ابحث في البنك، رتّب الأسئلة، وعدّل درجاتها'], ['pdf', 'ورقة PDF', FileUp, 'ارفع ورقة الامتحان ليحمّلها الطالب']].map(([m, l, Icon, hint]) => <button key={m} type="button" onClick={() => setMode(m)} className={`rounded-2xl border p-3 text-start transition ${mode === m ? 'border-brand-400 bg-brand-50' : 'border-ink-200 hover:bg-ink-50'}`}><Icon size={18} className="text-brand-700" /><b className="mt-2 block text-sm">{l}</b><span className="text-[11px] leading-5 text-ink-500">{hint}</span></button>)}</div>}
      {mode === 'auto' && <div className="rounded-2xl bg-ink-50 p-4"><div className="grid gap-3 sm:grid-cols-4"><div className="sm:col-span-1"><label className="label">المادة (اختياري)</label><input aria-label="المادة (اختياري)" className="input" value={form.subject} onChange={set('subject')} placeholder="كل المواد" /></div>{[['easy', 'سهل'], ['medium', 'متوسط'], ['hard', 'صعب']].map(([k, l]) => <div key={k}><label className="label">{l}</label><input aria-label={`عدد الأسئلة ${l}`} type="number" min="0" className="input" value={form[k]} onChange={set(k)} /></div>)}</div><p className="mt-3 text-xs text-ink-500">إجمالي {Number(form.easy) + Number(form.medium) + Number(form.hard)} سؤال. لو البنك لا يحتوي العدد المطلوب لأي مستوى ستظهر رسالة توضّح المتاح.</p></div>}
      {mode === 'pdf' && <div><label className="label">ملف الامتحان (PDF / صورة / Word)</label><input aria-label="ملف الامتحان (PDF / صورة / Word)" type="file" className="input" accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx" disabled={frozen} onChange={e => setPdfFile(e.target.files[0] || null)} />{uploadedPdf && !pdfFile && <a className="btn-soft mt-2" href={fileUrl(uploadedPdf)} target="_blank" rel="noreferrer">الملف الحالي</a>}<p className="mt-2 text-xs text-ink-500">{uploadedPdf && pdfFile ? 'الملف الجديد هيحل محل الورقة الحالية لما تحفظ. ' : ''}الطالب بيحمّل الورقة بس: الحل والتسليم والدرجة مش على المنصة. لو عايز الطلاب يسلّموا حلّهم ويتصحّح، اعمله «واجب» وارفع الورقة فيه.</p></div>}
      {mode === 'manual' && <ExamQuestionPicker selected={selected} setSelected={setSelected} total={total} frozen={frozen} />}
    </div>}

    {step === 'settings' && <div className="space-y-5">
      <section><h4 className="mb-2 inline-flex items-center gap-1.5 text-sm font-extrabold"><ShieldCheck size={16} className="text-brand-600" /> حماية المحاولة</h4>
        <div className="grid gap-2 sm:grid-cols-2">{[['shuffleQuestions', 'ترتيب عشوائي للأسئلة', 'كل طالب يرى ترتيباً مختلفاً'], ['shuffleOptions', 'ترتيب عشوائي للاختيارات', 'لا ينطبق على صح/خطأ'], ['fullscreen', 'إلزام ملء الشاشة', 'الخروج منه يُسجَّل في تقرير النزاهة'], ['disableCopy', 'تعطيل النسخ واللصق', 'داخل قاعة الامتحان فقط'], ['detectTabSwitch', 'رصد مغادرة الصفحة', 'التبديل لنافذة أخرى يُسجَّل بالوقت']].map(([k, l, h]) => <label key={k} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${form[k] ? 'border-brand-300 bg-brand-50' : 'border-ink-200'} ${frozen ? 'opacity-60' : ''}`}><input type="checkbox" className="mt-1" checked={form[k]} onChange={() => toggle(k)} disabled={frozen} /><span><b className="block text-sm">{l}</b><span className="text-[11px] text-ink-500">{h}</span></span></label>)}</div>
        <p className="mt-2 text-xs text-ink-400">هذه الإجراءات تردع وتوثّق، ولا تمنع الغش تقنياً بشكل مطلق؛ تقرير النزاهة مؤشر للمدرس وليس دليلاً قاطعاً.</p></section>
      <section><h4 className="mb-2 inline-flex items-center gap-1.5 text-sm font-extrabold"><CalendarClock size={16} className="text-brand-600" /> نافذة الامتحان (اختياري)</h4>
        <div className="grid gap-3 sm:grid-cols-2"><div><label className="label">يفتح في</label><input aria-label="يفتح في" type="datetime-local" className="input" value={form.startAt} onChange={set('startAt')} disabled={frozen} /></div><div><label className="label">يغلق في</label><input aria-label="يغلق في" type="datetime-local" className="input" value={form.endAt} onChange={set('endAt')} /></div></div>
        <p className="mt-2 text-xs text-ink-500">بتوقيت جهازك. بدون مواعيد يكون الامتحان متاحاً فور النشر حتى تغلقه يدوياً. وقت الطالب ينتهي عند الأقرب: مدة الامتحان أو موعد الإغلاق.</p></section>
      <section><h4 className="mb-2 inline-flex items-center gap-1.5 text-sm font-extrabold"><Eye size={16} className="text-brand-600" /> ماذا يرى الطالب بعد التسليم؟</h4>
        <div className="grid gap-2 sm:grid-cols-3">{[['AFTER_SUBMIT', 'فور التسليم', 'الدرجة ومراجعة الإجابات مباشرة'], ['AFTER_CLOSE', 'بعد إغلاق الامتحان', 'يمنع تسريب الأسئلة بين الطلاب'], ['NEVER', 'الدرجة فقط', 'بدون مراجعة الأسئلة']].map(([k, l, h]) => <label key={k} className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 ${form.showResults === k ? 'border-brand-300 bg-brand-50' : 'border-ink-200'}`}><input type="radio" className="mt-1" name="showResults" checked={form.showResults === k} onChange={() => setForm(f => ({ ...f, showResults: k }))} /><span><b className="block text-sm">{l}</b><span className="text-[11px] text-ink-500">{h}</span></span></label>)}</div>
        <label className={`mt-2 flex items-center gap-2 text-sm ${form.showResults === 'NEVER' ? 'opacity-50' : ''}`}><input type="checkbox" checked={form.showCorrectAnswers} onChange={() => toggle('showCorrectAnswers')} disabled={form.showResults === 'NEVER'} /> إظهار الإجابات الصحيحة والشرح في المراجعة</label></section>
    </div>}

    {step === 'review' && (!detail ? <PageLoader /> : <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2"><span className={`chip ${detail.summary.status === 'PUBLISHED' ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}>{detail.summary.status === 'PUBLISHED' ? 'منشور' : detail.summary.status === 'CLOSED' ? 'مغلق' : 'مسودة محفوظة · لم تُنشر بعد'}</span><span className="chip bg-ink-100 text-ink-600">{detail.summary.durationMinutes} دقيقة</span><span className="chip bg-ink-100 text-ink-600">{detail.summary.questionCount} سؤال</span><span className="chip bg-ink-100 text-ink-600">{detail.summary.totalPoints} درجة</span><span className="chip bg-ink-100 text-ink-600">نجاح {detail.summary.passPercent}٪</span></div>
      <h3 className="text-xl font-extrabold">{detail.summary.title}</h3>
      <div className="flex flex-wrap gap-2 text-xs">{detail.fullscreen && <span className="chip bg-amber-50 text-amber-700">ملء الشاشة</span>}{detail.disableCopy && <span className="chip bg-amber-50 text-amber-700">منع النسخ</span>}{detail.detectTabSwitch && <span className="chip bg-amber-50 text-amber-700">رصد المغادرة</span>}{detail.shuffleQuestions && <span className="chip bg-ink-100 text-ink-600">ترتيب عشوائي</span>}<span className="chip bg-ink-100 text-ink-600">النتائج: {{ AFTER_SUBMIT: 'فور التسليم', AFTER_CLOSE: 'بعد الإغلاق', NEVER: 'الدرجة فقط' }[detail.showResults]}</span>{detail.startAt && <span className="chip bg-brand-50 text-brand-700">يفتح {new Date(detail.startAt).toLocaleString('ar-EG')}</span>}{detail.endAt && <span className="chip bg-brand-50 text-brand-700">يغلق {new Date(detail.endAt).toLocaleString('ar-EG')}</span>}</div>
      {detail.summary.pdfKey && <a className="btn-soft" href={fileUrl(detail.summary.pdfKey)} target="_blank" rel="noreferrer">معاينة ملف الامتحان</a>}
      <div className="space-y-2">{detail.questions.map((q, i) => <div key={q.id} className="rounded-xl bg-ink-50 p-3 text-sm"><div className="flex justify-between gap-2"><span className="font-bold">{i + 1}. {q.stem}</span><span className="shrink-0 text-xs text-ink-500">{detail.pointsOverrides?.[i] ?? q.points} درجة</span></div><p className="mt-1 text-[11px] text-ink-400">{TYPES.find(([k]) => k === q.type)?.[1]} · {DIFF[q.difficulty]}{q.options?.length ? ` · الصحيح: ${q.options.filter(o => o.correct).map(o => o.text).join('، ')}` : q.correctAnswer ? ` · الإجابة: ${q.correctAnswer}` : ''}</p></div>)}</div>
    </div>)}

    {err && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{err}</p>}
  </Modal>
}
