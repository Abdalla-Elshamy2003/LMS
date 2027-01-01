import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import { Layers } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { usePageMeta } from '../lib/seo'
import { EmptyState, PageLoader } from '../components/ui'
import MarketingPage from '../features/marketing/MarketingPage'
import LoadProblem from '../features/marketing/LoadProblem'
import VideoDialog from '../features/marketing/VideoDialog'
import BundleHero from '../features/marketing/bundle/BundleHero'
import BundleRail from '../features/marketing/bundle/BundleRail'
import MemberSection from '../features/marketing/bundle/MemberSection'
import PackageOffer from '../features/marketing/bundle/PackageOffer'
import JoinSteps from '../features/marketing/bundle/JoinSteps'
import TeacherPicker from '../features/marketing/bundle/TeacherPicker'
import { bundleJsonLd, bundleTotals } from '../features/marketing/bundle/bundleModel'

/** Scroll-spy for the rail: the section crossing the middle of the screen is the "current" teacher. */
function useActiveSection(sections, ready) {
  const [active, setActive] = useState(0)
  useEffect(() => {
    if (!ready || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) setActive(Number(e.target.dataset.index))
    }), { rootMargin: '-45% 0px -50% 0px' })
    sections.current.forEach((el) => el && io.observe(el))
    return () => io.disconnect()
  }, [sections, ready])
  return active
}

/**
 * A teacher package's own landing page. The hero lines up every teacher with their subject; scrolling walks
 * through one section per teacher (their story and videos), with a sticky rail showing where you are. Every
 * video card leads into that teacher's own space, where all their courses live.
 */
export default function BundleLanding() {
  const { slug } = useParams()
  const { data, error, status, reload } = useResource(`/public/bundles/${slug}`)
  const [player, setPlayer] = useState(null)
  const sections = useRef([])
  const reduced = useReducedMotion()
  const active = useActiveSection(sections, Boolean(data))
  const go = useCallback((i) => sections.current[i]?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }), [reduced])
  usePageMeta({
    title: data?.name,
    description: data?.description || data?.tagline || undefined,
    path: `/packages/${slug}`,
    jsonLd: data ? bundleJsonLd(data) : undefined,
  })

  if (error && !data && status !== 404) return <LoadProblem onRetry={reload} />
  if (!data) {
    return (
      <MarketingPage>
        <div className="grid min-h-[70vh] place-items-center px-5 pt-24">
          {error
            ? <EmptyState icon={Layers} title="الباقة دي مش متاحة دلوقتي." action={<Link to="/#packages" className="btn-primary">شوف الباقات المتاحة</Link>} />
            : <PageLoader />}
        </div>
      </MarketingPage>
    )
  }

  const members = data.members || []
  const totals = bundleTotals(members)
  const price = Number(data.price || 0), value = Number(data.coursesValue || 0)

  return (
    <MarketingPage>
      <BundleHero bundle={data} members={members} totals={totals} price={price} onPick={go} />
      <BundleRail bundle={data} members={members} active={active} price={price} onPick={go} />
      {members.map((m, i) => (
        <MemberSection key={m.id ?? i} member={m} index={i} onPlay={setPlayer} sectionRef={(el) => { sections.current[i] = el }} />
      ))}
      {price > 0 && <PackageOffer bundle={data} members={members} price={price} value={value} courseCount={totals.courses} />}
      <JoinSteps paid={price > 0} />
      <TeacherPicker members={members} onPick={go} />
      <VideoDialog video={player} onClose={() => setPlayer(null)} />
    </MarketingPage>
  )
}
