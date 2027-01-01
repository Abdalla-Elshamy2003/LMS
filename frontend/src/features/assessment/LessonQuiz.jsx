import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, XCircle, Lightbulb, PlayCircle, HelpCircle, ListChecks, RotateCcw } from 'lucide-react'
import api, { fileUrl } from '../../lib/api'
import { Modal } from '../../components/ui'
import { useResource } from '../../hooks/useResource'
import { apiErrorMessage, httpStatus } from '../../lib/apiError'
import { Notice } from '../_shared'
import { clock, dueAt, leftAtEnd, withOptions } from './lessonQuiz.config'

/** The element now filling the screen, so a question can be drawn inside it. A bare <video> can hold nothing: it is left. */
function useFullscreenHost(active, videoRef) {
  const [host, setHost] = useState(null)
  useEffect(() => {
    const sync = () => setHost(document.fullscreenElement?.tagName === 'VIDEO' ? null : document.fullscreenElement)
    sync()
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  useEffect(() => {
    if (!active) return
    if (document.fullscreenElement?.tagName === 'VIDEO') document.exitFullscreen?.().catch(() => {})
    if (videoRef?.current?.webkitDisplayingFullscreen) videoRef.current.webkitExitFullscreen?.()
  }, [active, videoRef])
  return host
}

/**
 * The student's lesson questions. In our own player the video stops at each question and goes on only after an answer;
 * questions without a time come when it ends. Where nothing can be paused (`pausable` false: YouTube, Vimeo, the DRM
 * player, or a lesson without a video) the same questions wait in a card under the lesson.
 */
export function LessonQuizOverlay({ lessonId, videoRef, endedAt, pausable }) {
  const quiz = useResource(lessonId ? `/courses/lessons/${lessonId}/quiz` : null, { initial: [] })
  const checkpoints = quiz.data || []
  const [queue, setQueue] = useState([])
  const met = useRef(new Set())
  const active = queue[0] || null
  const host = useFullscreenHost(!!active, videoRef)

  useEffect(() => { met.current = new Set(); setQueue([]) }, [lessonId])

  // Polled rather than onTimeUpdate, so a seek past a question still triggers it. While one is open the video stays
  // stopped, whatever pressed play (a media key, the lock screen).
  useEffect(() => {
    if (!pausable || !checkpoints.length) return
    const tick = setInterval(() => {
      const v = videoRef?.current
      if (!v || v.paused) return
      if (active) { v.pause(); return }
      const due = dueAt(checkpoints, met.current, v.currentTime)
      if (due) { met.current.add(due.id); v.pause(); setQueue([due]) }
    }, 250)
    return () => clearInterval(tick)
  }, [checkpoints, active, videoRef, pausable])

  useEffect(() => {
    if (!endedAt || !pausable) return
    const left = leftAtEnd(checkpoints, met.current)
    left.forEach((c) => met.current.add(c.id))
    if (left.length) setQueue((q) => [...q, ...left])
  }, [endedAt, checkpoints, pausable])

  const next = () => {
    setQueue((q) => q.slice(1))
    const v = videoRef?.current
    if (queue.length === 1 && pausable && v && !v.ended) v.play?.().catch(() => {})
  }
  const answered = (id, correct) => quiz.setData((list) => list.map((c) => (c.id === id ? { ...c, myCorrect: correct } : c)))

  return (
    <>
      {quiz.error && (
        <Notice tone="warning">
          <span className="flex flex-wrap items-center gap-3">مقدرناش نحمّل أسئلة الدرس.
            <button type="button" className="btn-soft" onClick={quiz.reload}><RotateCcw size={15} aria-hidden="true" /> جرّب تاني</button></span>
        </Notice>
      )}
      {!pausable && checkpoints.length > 0 && <QuizCard checkpoints={checkpoints} onStart={(list) => setQueue(list)} />}
      {/* A new key per place: the dialog must be built again (focus included) when full screen opens or closes. */}
      {active && <QuestionDialog key={`${active.id}-${host ? 'full' : 'page'}`} question={active} last={queue.length === 1} host={host} onAnswered={answered} onNext={next} />}
    </>
  )
}

function QuizCard({ checkpoints, onStart }) {
  const open = checkpoints.filter((c) => c.myCorrect == null)
  return (
    <section className="card flex flex-wrap items-center justify-between gap-4 p-5">
      <div className="min-w-0">
        <h3 className="inline-flex items-center gap-2 font-extrabold text-ink-900"><ListChecks size={18} className="text-brand-600" aria-hidden="true" /> أسئلة الدرس</h3>
        <p className="mt-1 text-sm leading-7 text-ink-600">
          {open.length ? `خلّص الدرس وجاوب — فاضلك ${open.length} من ${checkpoints.length}.` : `جاوبت على كل الأسئلة (${checkpoints.length}). تقدر تعيدهم في أي وقت.`}
        </p>
      </div>
      <button type="button" className={open.length ? 'btn-primary' : 'btn-soft'} onClick={() => onStart(open.length ? open : checkpoints)}>
        <PlayCircle size={16} aria-hidden="true" /> {open.length ? 'جاوب دلوقتي' : 'حل الأسئلة تاني'}
      </button>
    </section>
  )
}

function QuestionDialog({ question: q, last, host, onAnswered, onNext }) {
  const choices = withOptions(q.type)
  const [picked, setPicked] = useState([])
  const [text, setText] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [gone, setGone] = useState(false)
  const [busy, setBusy] = useState(false)
  const ready = choices ? picked.length > 0 : text.trim().length > 0

  const submit = async () => {
    setBusy(true); setError('')
    try {
      const { data } = await api.post(`/courses/checkpoints/${q.id}/answer`, { selectedOptions: choices ? picked : null, answerText: choices ? null : text })
      setResult(data); onAnswered(q.id, data.correct)
    } catch (e) {
      // Not an answer yet: what was written stays, and the same button sends it again.
      const removed = httpStatus(e) === 404
      setGone(removed)
      setError(removed ? 'المدرس شال السؤال ده من الدرس. كمّل عادي.' : apiErrorMessage(e, 'إجابتك ما وصلتش. اتأكد من النت وابعتها تاني.'))
    } finally { setBusy(false) }
  }
  const pick = (id) => setPicked(q.type === 'MULTI_SELECT' ? (picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]) : [id])

  return (
    <Modal open dismissable={false} container={host} icon={HelpCircle} tone="grape" title={q.atSeconds == null ? 'سؤال على الدرس' : `سؤال عند ${clock(q.atSeconds)}`}
      footer={result || gone
        ? <button type="button" className="btn-primary" onClick={onNext}>{last ? <><PlayCircle size={16} aria-hidden="true" /> كمّل الدرس</> : 'السؤال التالي'}</button>
        : <button type="button" className="btn-primary" disabled={!ready || busy} onClick={submit}>{busy ? 'جارٍ الإرسال…' : error ? 'ابعت إجابتي تاني' : 'تأكيد الإجابة'}</button>}>
      <div className="space-y-4 text-ink-900">
        <p className="whitespace-pre-wrap text-base font-bold leading-8">{q.stem}</p>
        {q.imageKey && <img src={fileUrl(q.imageKey)} alt="صورة السؤال" className="max-h-72 w-auto max-w-full rounded-xl border border-ink-200" />}
        {choices ? (
          <div className="space-y-2">
            {q.options.map((o) => {
              const on = picked.includes(o.id)
              return (
                <button key={o.id} type="button" aria-pressed={on} disabled={!!result || busy} onClick={() => pick(o.id)}
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl border p-3 text-start ${on ? 'border-brand-400 bg-brand-50' : 'border-ink-200 hover:bg-ink-50'}`}>
                  <span aria-hidden="true" className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300'}`}>{on && <CheckCircle2 size={13} />}</span>
                  <span className="text-sm leading-7">{o.text}</span>
                </button>
              )
            })}
          </div>
        ) : <input dir="auto" aria-label="إجابتك" className="input" value={text} disabled={!!result || busy} onChange={(e) => setText(e.target.value)} placeholder="اكتب إجابتك" />}
        <Notice tone={gone ? 'warning' : 'danger'}>{error}</Notice>
        {result && <Verdict essay={q.type === 'ESSAY'} result={result} />}
      </div>
    </Modal>
  )
}

function Verdict({ essay, result }) {
  const right = result.correct
  return (
    <div role="status" className={`rounded-xl p-3 text-sm leading-7 ${essay ? 'bg-brand-50 text-brand-900' : right ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
      <p className="flex items-center gap-2 font-bold">
        {essay || right ? <CheckCircle2 size={17} aria-hidden="true" /> : <XCircle size={17} aria-hidden="true" />}
        {essay ? 'إجابتك اتسجّلت' : right ? 'إجابة صحيحة' : 'إجابة غير صحيحة'}
      </p>
      {!right && result.correctAnswer && <p className="mt-1">{essay ? 'الإجابة النموذجية' : 'الإجابة الصحيحة'}: {result.correctAnswer}</p>}
      {result.explanation && <p className="mt-1 flex gap-2"><Lightbulb size={16} className="mt-1 shrink-0" aria-hidden="true" />{result.explanation}</p>}
    </div>
  )
}
