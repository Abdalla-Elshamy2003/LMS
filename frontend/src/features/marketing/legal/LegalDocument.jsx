import { Link } from 'react-router-dom'
import { CONTACT, LEGAL_LINKS, UPDATED } from './legalDocs'

const anchor = (i) => `section-${i + 1}`

/** Tabs between the three policies; the current one is marked for assistive tech and by colour and weight. */
function PolicyNav({ kind }) {
  return (
    <nav aria-label="سياسات المنصة" className="mt-8 flex flex-wrap gap-x-6 gap-y-1 border-b border-ink-200">
      {LEGAL_LINKS.map(([to, label]) => {
        const current = to === `/${kind}`
        return (
          <Link key={to} to={to} aria-current={current ? 'page' : undefined}
            className={`-mb-px inline-flex min-h-[44px] items-center border-b-2 text-sm font-semibold transition ${current ? 'border-brand-600 text-brand-800' : 'border-transparent text-ink-600 hover:border-ink-300 hover:text-ink-900'}`}>
            {label}
          </Link>
        )
      })}
    </nav>
  )
}

/** One policy as a reading page: title, intro, a contents list, then numbered sections at a 65–75 character measure. */
export default function LegalDocument({ kind, doc }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-x-16 px-5 pb-24 pt-28 sm:pt-36 lg:grid-cols-[minmax(0,37rem)_1fr]">
      <article>
        <h1 className="text-4xl font-extrabold leading-tight text-ink-900 sm:text-5xl">{doc.title}</h1>
        <p className="mt-3 text-sm text-ink-500">آخر تحديث: {UPDATED}</p>
        <p className="mt-6 text-lg leading-loose text-ink-700">{doc.intro}</p>
        <PolicyNav kind={kind} />

        {doc.sections.map(([heading, points], i) => (
          <section key={heading} id={anchor(i)} aria-labelledby={`${anchor(i)}-title`} className="scroll-mt-28 pt-10">
            <h2 id={`${anchor(i)}-title`} className="text-2xl font-bold text-ink-900">{heading}</h2>
            <ul className="mt-4 list-disc space-y-3 ps-5 text-[17px] leading-loose text-ink-700 marker:text-brand-500">
              {points.map((p) => <li key={p}>{p}</li>)}
            </ul>
          </section>
        ))}

        <p className="mt-12 border-t border-ink-200 pt-6 leading-loose text-ink-700">
          أي سؤال؟ ابعتلنا على <a href={`mailto:${CONTACT}`} className="font-semibold text-brand-700 underline"><bdi dir="ltr">{CONTACT}</bdi></a> أو
          من <Link to="/contact" className="font-semibold text-brand-700 underline">صفحة التواصل</Link>.
        </p>
      </article>

      <nav aria-label="محتويات الصفحة" className="hidden lg:block">
        <div className="sticky top-28 border-s border-ink-200 ps-6">
          <p className="font-display text-base font-bold text-ink-900">في الصفحة دي</p>
          <ol className="mt-3 space-y-1 text-sm">
            {doc.sections.map(([heading], i) => (
              <li key={heading}><a href={`#${anchor(i)}`} className="block py-1.5 text-ink-600 hover:text-brand-700">{heading}</a></li>
            ))}
          </ol>
        </div>
      </nav>
    </div>
  )
}
