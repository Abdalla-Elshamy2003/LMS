import { Fragment, useEffect, useState } from 'react'
import { ArrowLeft, ArrowUpLeft, Check, Play } from 'lucide-react'
import { useReducedMotion } from 'framer-motion'
import Pinned from '../../../components/board/Pinned'
import { TRUST_POINTS } from './teacherLanding.data'

/**
 * The hero headline, optionally revealed word by word as if someone were writing it (the teacher's
 * "typingEffect" switch). Every word is laid out from the start and only faded in, so the heading never
 * grows or pushes the page down while it plays; whole words rather than letters, so Arabic keeps its
 * joined shapes. Screen readers get the full sentence at once through aria-label.
 */
function TypedHeadline({ text, on, className }) {
  const words = (text || '').split(/\s+/).filter(Boolean)
  const [shown, setShown] = useState(on ? 0 : words.length)
  useEffect(() => {
    if (!on) { setShown(words.length); return }
    setShown(0)
    let n = 0, timer
    const next = () => { n += 1; setShown(n); if (n < words.length) timer = setTimeout(next, 170 + Math.random() * 140) }
    timer = setTimeout(next, 450)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, on])
  if (!on) return <h1 className={className}>{text}</h1>
  return (
    <h1 aria-label={text} className={className}>
      {words.map((w, i) => <Fragment key={i}>{i > 0 && ' '}<span aria-hidden="true" className={`transition-opacity duration-300 ${i < shown ? 'opacity-100' : 'opacity-0'}`}>{w}</span></Fragment>)}
    </h1>
  )
}

/** The teacher on their board: their own headline, the way to the courses, and their photo or poster pinned beside it. */
export default function TeacherHero({ profile: p, poster, theme, demo }) {
  const reduced = useReducedMotion()
  return (
    <section id="home" className="px-5 pb-14 pt-10 sm:pt-16">
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="text-center lg:col-span-7 lg:text-start">
          <TypedHeadline text={p.headline} on={Boolean(p.typingEffect) && !reduced}
            className="text-4xl font-extrabold leading-[1.35] text-ink-900 sm:text-5xl sm:leading-[1.3] lg:text-[3.5rem]" />
          <p className="mt-5 max-w-[56ch] whitespace-pre-line text-lg leading-loose text-ink-700 max-lg:mx-auto">{p.description}</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <a href="#courses" className="btn-primary btn-lg">اكتشف كورساتك <ArrowLeft size={19} aria-hidden="true" /></a>
            {demo && <a href="#lessons" className="btn-outline btn-lg"><Play size={16} fill="currentColor" aria-hidden="true" /> خد فكرة عن الشرح</a>}
          </div>
          <ul className="mt-7 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm font-medium text-ink-700 lg:justify-start">
            {TRUST_POINTS.map((t) => <li key={t} className="flex items-center gap-1.5"><Check size={16} strokeWidth={3} className="text-mint-600" aria-hidden="true" />{t}</li>)}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-[24rem] lg:col-span-5">
          <span className="marker-note absolute -top-7 start-0 -rotate-6 text-2xl text-ink-300" dir="ltr" aria-hidden="true">{theme.floats[0]}</span>
          <span className="marker-note absolute -bottom-6 end-2 rotate-3 text-xl text-ink-300" dir="ltr" aria-hidden="true">{theme.floats[2]}</span>
          <Pinned magnet="sun" tilt={-2} className="pinned-lift p-2.5">
            <img src={poster || p.photoUrl} alt={`مستر ${p.name}، ${p.tagline}`} fetchPriority="high" width="561" height="701"
              className={`w-full rounded-[10px] bg-ink-100 object-cover ${poster ? 'aspect-[1122/1402]' : 'aspect-[4/5] object-top'}`} />
            {!poster && (
              <p className="px-2 pb-1 pt-3 text-center">
                <span className="block font-display text-xl font-extrabold text-ink-900">مستر {p.name}</span>
                <span className="marker-note text-lg">نفهمها.. نحلّها!</span>
              </p>
            )}
          </Pinned>
        </div>
      </div>

      <div className="mx-auto mt-14 flex max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-4 border-y border-ink-200 py-5 text-sm font-semibold text-ink-900 lg:justify-between">
        {theme.strip.map(([Icon, text]) => <span key={text} className="flex items-center gap-2.5"><Icon size={20} className="text-brand-600" aria-hidden="true" /> {text}</span>)}
        <a href="#courses" className="inline-flex min-h-[44px] items-center gap-2 text-brand-700 hover:underline">{theme.cta} <ArrowUpLeft size={17} aria-hidden="true" /></a>
      </div>
    </section>
  )
}
