import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, ChevronLeft, Plus } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { apiErrorMessage } from '../lib/apiError'
import { ErrorState, Skeleton, Tag } from '../components/ui'
import { LessonQuizOverlay, LessonQuizManager } from '../features/assessment/LessonQuiz'
import { UnitsOverview, UnitLessons } from '../features/course/CourseMap'
import CourseDialogs from '../features/learning/CourseDialogs'
import LessonStage from '../features/learning/LessonStage'
import LessonDetails from '../features/learning/LessonDetails'
import LessonSidebar from '../features/learning/LessonSidebar'
import { isVideo, mediaUrl } from '../features/learning/lessonMedia'

const STAFF_ROLES = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'TEACHER', 'ASSISTANT', 'CONTENT_MANAGER']
const HEAD_OFFICE = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER']
const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })

function WorkspaceSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="جارٍ التحميل">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-9 w-2/3" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 w-full" />)}</div>
    </div>
  )
}

export default function LessonWorkspace() {
  const { id } = useParams()
  const { user } = useAuth()
  const student = user.role === 'STUDENT'
  const staff = STAFF_ROLES.includes(user.role)
  const [params, setParams] = useSearchParams()
  const [course, setCourse] = useState(null)
  const [progress, setProgress] = useState([])
  const [learners, setLearners] = useState([])
  const [watchLog, setWatchLog] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [modal, setModal] = useState(null)
  const [materialId, setMaterialId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [previewing, setPreviewing] = useState(student)
  const [videoEndedAt, setVideoEndedAt] = useState(null)
  const lastSaved = useRef(0)
  const video = useRef(null)
  const saveQueue = useRef(Promise.resolve())

  const load = async () => {
    setError('')
    try {
      const requestedAcademy = params.get('academy')
      if (requestedAcademy && HEAD_OFFICE.includes(user.role)) {
        const { data } = await api.get('/academies')
        const academy = data.find(a => String(a.id) === requestedAcademy)
        if (!academy) throw new Error('غير مسموح بفتح هذه المساحة')
        const current = JSON.parse(sessionStorage.getItem('manarah_academy') || 'null')
        if (String(current?.id) !== requestedAcademy) {
          sessionStorage.setItem('manarah_academy', JSON.stringify({ id: academy.id, name: academy.name, slug: academy.slug }))
          const target = new URL(window.location.href)
          target.searchParams.delete('academy')
          window.location.replace(target.pathname + target.search)
          return
        }
      }
      const [c, p] = await Promise.all([
        api.get(`/courses/${id}`),
        student || staff
          ? api.get(`/learning/courses/${id}/${student ? 'progress' : 'learners'}`)
          : Promise.resolve({ data: [] }),
      ])
      setCourse(c.data)
      student ? setProgress(p.data) : setLearners(p.data)
      if (staff) api.get(`/learning/courses/${id}/watch-log`).then((r) => setWatchLog(r.data)).catch(() => setWatchLog([]))
    } catch (e) {
      setError(apiErrorMessage(e, 'تعذّر تحميل الدروس. حاول مرة أخرى.'))
    }
  }
  useEffect(() => {
    setCourse(null)
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const lessons = course?.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title, moduleId: m.id }))) || []
  // One step at a time: the course's units, then a unit's lessons (?unit=), then a lesson (?lesson=).
  const active = lessons.find((l) => String(l.id) === params.get('lesson'))
  const unitIndex = course
    ? course.modules.findIndex((m) => (active ? m.id === active.moduleId : String(m.id) === params.get('unit')))
    : -1
  const unit = unitIndex >= 0 ? course.modules[unitIndex] : null
  const activeIndex = active ? lessons.findIndex((l) => l.id === active.id) : -1
  // Where a student left off: the first lesson they haven't finished.
  const resume = lessons.find((l) => !progress.some((p) => p.lessonId === l.id && p.completed))
  const saved = progress.find((p) => p.lessonId === active?.id)
  const materials = active?.materials || []
  // An uploaded video (videoAssetId) has no public URL: the protected player asks the server for it.
  const videos = materials.filter((m) => isVideo(m) && (m.videoAssetId || mediaUrl(m)))
  const selected = videos.find((m) => m.id === materialId) || videos[0]
  const completed = progress.filter((p) => p.completed).length

  useEffect(() => {
    setMaterialId(null)
    setPreviewing(student)
    lastSaved.current = 0
    setVideoEndedAt(null)
    setNotice('')
  }, [active?.id, student])

  const choose = (lesson) => { setParams({ lesson: lesson.id }); toTop() }
  const openUnit = (unitId) => { setParams({ unit: unitId }); toTop() }
  const openCourse = () => setParams({})

  const save = async (position, done = false) => {
    if (!student || !active) return
    const lessonId = active.id
    saveQueue.current = saveQueue.current.then(async () => {
      try {
        const r = await api.put(`/learning/lessons/${lessonId}/progress`, {
          position: Math.min(86400, Math.max(0, Math.floor(position || 0))),
          completed: done,
        })
        setProgress((ps) => [...ps.filter((p) => p.lessonId !== r.data.lessonId), r.data])
        setNotice('')
      } catch {
        setNotice('تعذّر حفظ التقدّم. اتأكد من الاتصال واضغط حفظ التقدّم للمحاولة مرة أخرى.')
      }
    })
    return saveQueue.current
  }
  const markDone = async () => {
    setSaving(true)
    await save(video.current?.currentTime ?? saved?.lastPosition ?? 0, true)
    setSaving(false)
  }
  const closeAndReload = () => { setModal(null); load() }

  if (error) return (
    <div className="card">
      <ErrorState message={error} onRetry={load} />
      <p className="pb-8 text-center"><Link to="/app/courses" className="btn-ghost">العودة للكورسات</Link></p>
    </div>
  )
  if (!course) return <WorkspaceSkeleton />

  const showPreview = student && previewing && !!active
  const player = {
    videoRef: video,
    position: videos.length === 1 ? saved?.lastPosition || 0 : 0,
    onProgress: (pos) => { if (student && Math.abs(pos - lastSaved.current) >= 15) { lastSaved.current = pos; save(pos) } },
    onPause: (pos) => save(pos),
    onEnded: (pos) => { save(pos, videos.length === 1); setVideoEndedAt(Date.now()) },
  }
  const addMaterial = () => setModal({ type: 'material', lessonId: active.id })

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/app/learning" className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-ink-600 hover:text-brand-700">
          <ArrowRight size={16} aria-hidden="true" /> مكتبة التعلّم
        </Link>
        <Tag tone="mint">{student ? 'مساحة الطالب' : 'استوديو المدرس والإدارة'}</Tag>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="page-title">{course.summary.title}</h2>
          <p className="mt-1 text-sm text-ink-500">
            {[course.summary.subject, course.summary.grade || course.summary.gradeLevel, course.summary.teacherName].filter(Boolean).join(' · ')}
            {' · '}{course.modules.length} وحدة · {lessons.length} درس
          </p>
        </div>
        {staff && !active && !unit && (
          <button type="button" className="btn-primary" onClick={() => setModal({ type: 'module' })}><Plus size={17} aria-hidden="true" /> وحدة جديدة</button>
        )}
      </div>
      {!active && notice && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{notice}</p>}

      {!active ? (
        unit ? (
          <UnitLessons unit={unit} index={unitIndex} progress={progress} staff={staff} student={student}
            onBack={openCourse} onOpenLesson={choose} onModal={setModal} onChanged={load} onError={setNotice} />
        ) : (
          <UnitsOverview course={course} progress={progress} staff={staff} student={student} resume={resume}
            onOpenUnit={openUnit} onOpenLesson={choose} onModal={setModal} onChanged={load} onError={setNotice} />
        )
      ) : (
        <>
          <nav aria-label="مكانك في الكورس" className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm text-ink-600">
              <button type="button" onClick={openCourse} className="min-h-[44px] font-bold hover:text-brand-700">كل الوحدات</button>
              <ChevronLeft size={14} aria-hidden="true" />
              <button type="button" onClick={() => openUnit(unit.id)} className="min-h-[44px] text-start font-bold hover:text-brand-700">الوحدة {(unitIndex + 1).toLocaleString('ar-EG')}: {unit.title}</button>
              <ChevronLeft size={14} aria-hidden="true" />
              <span className="font-bold text-ink-900" aria-current="page">{active.title}</span>
            </p>
            <span className="flex flex-wrap gap-2">
              {activeIndex > 0 && <button type="button" className="btn-ghost" onClick={() => choose(lessons[activeIndex - 1])}><ArrowRight size={15} aria-hidden="true" /> الدرس اللي فات</button>}
              {activeIndex < lessons.length - 1 && <button type="button" className="btn-soft" onClick={() => choose(lessons[activeIndex + 1])}>الدرس اللي بعده <ChevronLeft size={15} aria-hidden="true" /></button>}
            </span>
          </nav>
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-5">
              <LessonStage lesson={active} course={course} videos={videos} materials={materials} selected={selected} showPreview={showPreview}
                staff={staff} player={player} onStart={() => setPreviewing(false)} onSelectVideo={setMaterialId} onAddMaterial={addMaterial} />
              {student && !previewing && <LessonQuizOverlay lessonId={active.id} videoRef={video} endedAt={videoEndedAt} />}
              {staff && <LessonQuizManager lessonId={active.id} videoRef={video} />}
              {notice && (
                <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                  <span className="min-w-0 flex-1">{notice}</span>
                  {student && <button type="button" className="btn-soft" onClick={() => save(video.current?.currentTime ?? saved?.lastPosition ?? 0)}>حفظ التقدّم</button>}
                </div>
              )}
              <LessonDetails key={active.id} lesson={active} course={course} materials={materials} learners={learners} watchLog={watchLog}
                lessonCount={lessons.length} nextLesson={lessons[activeIndex + 1]} student={student} staff={staff} saved={saved} saving={saving}
                onMarkDone={markDone} onAddMaterial={addMaterial} onOpenLesson={choose} onReload={load} onNotice={setNotice} />
            </div>
            <LessonSidebar unit={unit} unitIndex={unitIndex} activeId={active.id} progress={progress} student={student} staff={staff}
              totals={{ completed, lessons: lessons.length }} onOpenUnit={() => openUnit(unit.id)} onOpenLesson={choose} onModal={setModal} />
          </div>
        </>
      )}

      <CourseDialogs modal={modal} courseId={id} onClose={() => setModal(null)} onDone={closeAndReload}
        onLessonDeleted={(lesson) => { if (String(lesson.id) === params.get('lesson')) setParams({ unit: lesson.moduleId || unit?.id || '' }) }} />
    </div>
  )
}
