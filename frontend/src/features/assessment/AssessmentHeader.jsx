import PageHero from '../../components/shell/PageHero'
import { fmtNum } from '../../lib/format'

/**
 * Opens an assessment screen (exams, homework): the page header (title, one line of context, the page's main buttons)
 * and, under it, the figures that say what waits.
 */
export default function AssessmentHeader({ title, description, actions, stats = [] }) {
  return (
    <>
      <PageHero title={title} description={description} group="assessment" actions={actions} />
      {stats.length > 0 && (
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-ink-200 bg-ink-200 sm:grid-cols-4">
          {stats.map(([label, count]) => (
            <div key={label} className="flex flex-col-reverse bg-white px-4 py-3 sm:px-5 sm:py-4">
              <dt className="mt-1 text-xs font-semibold text-ink-500">{label}</dt>
              <dd className="tabular font-display text-2xl font-extrabold leading-none text-ink-900">{typeof count === 'number' ? fmtNum(count) : count}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  )
}
