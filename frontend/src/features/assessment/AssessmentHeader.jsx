/**
 * Opens an assessment screen (exams, homework): one line of context and the figures that say what waits.
 * The page title itself is shown by the app header, so it is kept here for assistive tech only.
 */
export default function AssessmentHeader({ title, description, stats = [] }) {
  return (
    <section aria-label={title}>
      <h2 className="sr-only">{title}</h2>
      {description && <p className="max-w-2xl text-sm leading-7 text-ink-600">{description}</p>}
      {stats.length > 0 && (
        <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-ink-200 bg-ink-200 sm:grid-cols-4">
          {stats.map(([label, count]) => (
            <div key={label} className="flex flex-col-reverse bg-white px-4 py-3 sm:px-5 sm:py-4">
              <dt className="mt-1 text-xs font-semibold text-ink-500">{label}</dt>
              <dd className="tabular font-display text-2xl font-extrabold leading-none text-ink-900">{count}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
