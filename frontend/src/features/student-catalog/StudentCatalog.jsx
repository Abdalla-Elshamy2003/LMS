import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Clock3, GraduationCap, KeyRound, Lock, PlayCircle, RefreshCw, Sparkles, Wallet } from 'lucide-react'
import api from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { forYear } from '../../lib/schoolYears'
import { planLabel } from '../../lib/subscriptions'
import { usePlatformMethods } from '../payments/usePlatformMethods'
import { courseHref } from '../../lib/courseNavigation'
import { apiErrorMessage } from '../../lib/apiError'
import { EmptyState, ErrorState, SkeletonList, Spinner, Tag } from '../../components/ui'
import PageHero from '../../components/shell/PageHero'
import CatalogCourseCard, { CatalogGroup, priceOf } from './CatalogCourseCard'
import { Paged } from '../_shared'
import PlanCard from './PlanCard'
import PayModal from './PayModal'
import { CodeModal, YearModal } from './CatalogModals'

/**
 * The student's courses with their current teacher (GET /me/catalog): their subscription to a year and subject (when
 * it started, when it ends), what they study, what waits for payment, and everything the teacher offers for their
 * school year — a course the teacher publishes later appears here by itself, and opens by itself while subscribed.
 * Free courses open on the spot; paid ones come with the year's subscription, which waits here with the teacher's
 * payment numbers until the teacher's code is entered (or the teacher activates it).
 */
export default function StudentCatalog({ compact = false }) {
  const { user, switchTeacher } = useAuth()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const focus = Number(params.get('focus')) || null
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [payFor, setPayFor] = useState(null)
  const [codeFor, setCodeFor] = useState(null)
  const [pickYear, setPickYear] = useState(false)
  const opened = useRef(false)
  // How to pay: through the platform once head office set it up, otherwise the teacher's own numbers.
  const platform = usePlatformMethods()

  const load = () => api.get('/me/catalog').then((r) => { setData(r.data); setError(''); return r.data }).catch((e) => setError(apiErrorMessage(e, 'تعذّر تحميل كورساتك')))
  useEffect(() => { load() }, [])

  // Arriving from a course picked on the teacher's page: bring that course into view, and if it waits for payment,
  // show how to pay right away.
  useEffect(() => {
    if (!data || !focus || opened.current) return
    opened.current = true
    const c = data.courses.find((x) => x.id === focus)
    if (c?.state === 'PENDING') setPayFor({ course: c, plan: data.plans?.find((p) => p.id === c.planId) })
    setTimeout(() => document.getElementById(`course-${focus}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250)
  }, [data, focus])

  const plainHero = compact ? null : <PageHero group="learning" />
  if (error && !data) return <>{plainHero}<div className="card"><ErrorState message={error} onRetry={() => { setError(''); load() }} /></div></>
  if (!data) return <>{plainHero}<SkeletonList rows={compact ? 2 : 4} className="h-28" /></>

  const studying = data.courses.filter((c) => c.state === 'ACTIVE' || c.state === 'COMPLETED')
  const waiting = data.courses.filter((c) => c.state === 'PENDING')
  const offered = data.courses.filter((c) => c.state === 'NONE')
  const closed = data.courses.filter((c) => c.state === 'CLOSED')
  const expired = data.courses.filter((c) => c.state === 'EXPIRED')
  // The course a link asked for leads its list, so it is never on a later page.
  const lead = (list) => [...list].sort((a, b) => (b.id === focus) - (a.id === focus))
  const shownOffered = compact ? offered.slice(0, 6) : lead(offered)
  const planOf = (c) => (c.planId ? data.plans?.find((p) => p.id === c.planId) : null)

  // A free course opens now; a paid one asks for its year's subscription and shows how to pay.
  const request = async (c) => {
    setBusyId(c.id); setError('')
    try {
      const { data: r } = await api.post(`/me/catalog/${c.id}/request`)
      const fresh = await load()
      if (r.state === 'ACTIVE') nav(courseHref(c, user.role))
      else if (r.state === 'PENDING') {
        const course = fresh?.courses.find((x) => x.id === c.id) || c
        setPayFor({ course, plan: fresh?.plans?.find((p) => p.id === course.planId) })
      }
    } catch (e) {
      setError(apiErrorMessage(e, 'تعذّر الاشتراك'))
    } finally {
      setBusyId(null)
    }
  }

  // Subscribe to (or renew) a year's plan straight from its card.
  const subscribe = async (plan) => {
    setBusyId(`plan-${plan.id}`); setError('')
    try {
      await api.post(`/me/plans/${plan.id}/request`)
      const fresh = await load()
      setPayFor({ plan: fresh?.plans?.find((p) => p.id === plan.id) || plan })
    } catch (e) {
      setError(apiErrorMessage(e, 'تعذّر إرسال الطلب'))
    } finally {
      setBusyId(null)
    }
  }

  const redeemed = async (result) => {
    setCodeFor(null); setPayFor(null); setError('')
    // A code from another teacher opened the course with them (the same account joined them); a package code
    // opens a whole package.
    if (result?.switchTo) return switchTeacher(result.switchTo, '/app/courses')
    if (result?.bundleId) return nav('/app/my-package')
    await load()
  }

  const title = data.teacher ? `كورساتك مع ${data.teacher.name}` : 'كورساتك'
  const yearButton = (
    <button type="button" onClick={() => setPickYear(true)} className="btn-soft w-full sm:w-auto">
      سنتك الدراسية: {data.grade || 'اختار سنتك'} <span className="opacity-75">· تغيير</span>
    </button>
  )
  const gradeNote = !data.grade && (
    <p className="bg-amber-50 px-5 py-3 text-xs font-semibold leading-6 text-amber-800">
      اختار سنتك الدراسية عشان نعرضلك كورسات سنتك بس، وأول ما المدرس ينزّل حاجة جديدة لسنتك تظهرلك هنا.
    </p>
  )

  return (
    <div className="space-y-6">
      {compact ? (
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-4 p-5 sm:p-6">
            {data.teacher?.photoUrl
              ? <img src={data.teacher.photoUrl} alt="" width="56" height="56" className="h-14 w-14 rounded-2xl bg-brand-50 object-cover object-top" />
              : <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-700"><GraduationCap size={26} aria-hidden="true" /></span>}
            <div className="min-w-0 flex-1">
              <h2 className="section-title">{title}</h2>
              {data.teacher?.subject && <p className="mt-0.5 text-sm text-ink-500">{data.teacher.subject}</p>}
            </div>
            {yearButton}
          </div>
          {gradeNote}
        </section>
      ) : (
        <>
          <PageHero title={title} description={data.teacher?.subject} group="learning" actions={yearButton} />
          {gradeNote && <div className="card overflow-hidden">{gradeNote}</div>}
        </>
      )}

      {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p>}

      {(data.plans || []).length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2">
          {data.plans.map((p) => <PlanCard key={p.id} p={p} busy={busyId === `plan-${p.id}`}
            onSubscribe={() => subscribe(p)} onPay={() => setPayFor({ plan: p })} onCode={() => setCodeFor({ title: planLabel(p), plan: true })} />)}
        </ul>
      )}

      {data.courses.length === 0 && (
        <div className="card">
          <EmptyState topic="courses" title="مفيش كورسات لسنتك دلوقتي" hint="أول ما المدرس ينزّل كورس لسنتك هيظهرلك هنا على طول، وهيوصلك إشعار." />
        </div>
      )}

      {waiting.length > 0 && (
        <CatalogGroup title="مستني الدفع" hint={platform?.length
          ? 'ادفع من «مدفوعاتي»: كود فوري أو فودافون كاش وإنستاباي — والاشتراك يبدأ أول ما الدفع يتأكد.'
          : 'حوّل للمدرس، وبعدها اكتب الكود اللي هيبعتهولك — أو المدرس يفعّله من عنده.'}>
          {waiting.map((c) => (
            <CatalogCourseCard key={c.id} c={c} plan={planOf(c)} focused={focus === c.id} badge={<Tag tone="warning" icon={Clock3}>مستني الدفع</Tag>}>
              <button type="button" onClick={() => setPayFor({ course: c, plan: planOf(c) })} className="btn-primary w-full"><Wallet size={16} aria-hidden="true" /> إزاي أدفع؟</button>
              <button type="button" onClick={() => setCodeFor(c)} className="btn-ghost w-full"><KeyRound size={14} aria-hidden="true" /> معايا الكود</button>
            </CatalogCourseCard>
          ))}
        </CatalogGroup>
      )}

      {studying.length > 0 && (
        <Paged items={lead(studying)} size={9} noun="كورس">{(rows) => <CatalogGroup title="كورساتك" hint={`${studying.length} كورس مفتوح`}>
          {rows.map((c) => (
            <CatalogCourseCard key={c.id} c={c} owned focused={focus === c.id}
              badge={<Tag tone="success" icon={CheckCircle2}>{c.state === 'COMPLETED' ? 'خلّصته' : 'مفتوح'}</Tag>}>
              <Link to={courseHref(c, user.role)} className="btn-primary w-full"><PlayCircle size={16} aria-hidden="true" /> ادخل على الكورس</Link>
            </CatalogCourseCard>
          ))}
        </CatalogGroup>}</Paged>
      )}

      {expired.length > 0 && (
        <CatalogGroup title="اشتراكك خلص" hint="جدّد الاشتراك والكورسات دي تتفتح تاني بكل اللي فيها.">
          {expired.map((c) => (
            <CatalogCourseCard key={c.id} c={c} plan={planOf(c)} badge={<Tag icon={Lock}>مقفول</Tag>}>
              <button type="button" disabled={busyId === c.id} onClick={() => request(c)} className="btn-primary w-full">
                {busyId === c.id ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <><RefreshCw size={15} aria-hidden="true" /> جدّد الاشتراك</>}
              </button>
            </CatalogCourseCard>
          ))}
        </CatalogGroup>
      )}

      {shownOffered.length > 0 && (
        <Paged items={shownOffered} size={9} noun="كورس">{(rows) => <CatalogGroup title={data.grade ? `متاح ${forYear(data.grade)}` : 'كورسات المدرس'} hint="اشتراك واحد بيفتح كل كورسات السنة، واللي المدرس ينزّله بعدين بيتفتح لوحده.">
          {rows.map((c) => {
            const free = c.free || priceOf(c) <= 0
            return (
              <CatalogCourseCard key={c.id} c={c} plan={planOf(c)} focused={focus === c.id}
                badge={c.isNew ? <Tag tone="brand" icon={Sparkles}>جديد</Tag> : !c.year ? <Tag>لكل السنين</Tag> : null}>
                <button type="button" disabled={busyId === c.id} onClick={() => request(c)} className="btn-primary w-full">
                  {busyId === c.id ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : free ? 'ابدأ مجاناً' : `اشترك في ${c.year || data.grade || 'السنة'}`}
                </button>
                {!free && <button type="button" onClick={() => setCodeFor(c)} className="btn-ghost w-full"><KeyRound size={14} aria-hidden="true" /> معايا كود اشتراك</button>}
              </CatalogCourseCard>
            )
          })}
          {compact && offered.length > shownOffered.length && (
            <li>
              <Link to="/app/courses" className="card-interactive grid h-full min-h-40 place-items-center p-6 text-sm font-semibold text-brand-700">
                <span className="inline-flex items-center gap-2">شوف الـ{offered.length} كورس <ArrowLeft size={16} aria-hidden="true" /></span>
              </Link>
            </li>
          )}
        </CatalogGroup>}</Paged>
      )}

      {!compact && closed.length > 0 && (
        <CatalogGroup title="موقوفة" hint="المدرس وقّف اشتراكك في الكورسات دي. لو ده غلط تواصل معاه.">
          {closed.map((c) => <CatalogCourseCard key={c.id} c={c} badge={<Tag icon={Lock}>موقوف</Tag>} />)}
        </CatalogGroup>
      )}

      {payFor && <PayModal course={payFor.course} plan={payFor.plan} payment={data.payment} teacher={data.teacher} platform={platform}
        onPayNow={(p) => nav(`/app/my-payments?plan=${p.id}`)}
        onClose={() => {
          setPayFor(null)
          if (focus) { params.delete('focus'); setParams(params, { replace: true }) }
        }} onHaveCode={() => { setCodeFor(payFor.course || { title: planLabel(payFor.plan) }); setPayFor(null) }} />}
      {codeFor && <CodeModal course={codeFor} onClose={() => setCodeFor(null)} onDone={redeemed} />}
      {pickYear && <YearModal current={data.grade} years={data.years} onClose={() => setPickYear(false)}
        onSaved={async () => { setPickYear(false); await load() }} />}
    </div>
  )
}
