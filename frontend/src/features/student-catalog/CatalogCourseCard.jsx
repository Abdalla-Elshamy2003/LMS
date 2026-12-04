import { Card } from '../../components/ui'
import { fmtMoney } from '../../lib/format'
import { planLabel, planPrice } from '../../lib/subscriptions'

export const priceOf = (c) => Number(c.finalPrice ?? c.price ?? 0)

/** A titled group of course cards (waiting for payment, open, offered…). */
export function CatalogGroup({ title, hint, children }) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="section-title">{title}</h2>
        {hint && <p className="max-w-xl text-xs leading-5 text-ink-500">{hint}</p>}
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</ul>
    </section>
  )
}

/** One course in the catalogue. `children` are its actions; `badge` is its state. */
export default function CatalogCourseCard({ c, plan, owned, badge, focused, children }) {
  const price = priceOf(c)
  return (
    <Card as="li" id={`course-${c.id}`} mark ink={owned ? 'mint' : 'brand'} padding="" className={`flex flex-col ${focused ? 'ring-2 ring-brand-500 ring-offset-2' : ''}`}>
      {/* A cover is the teacher's designed artwork: shown whole (4:3), and it already names the year. */}
      <div className={`relative overflow-hidden bg-brand-800 ${c.coverUrl ? 'aspect-[4/3]' : 'h-24'}`}>
        {c.coverUrl && <img src={c.coverUrl} alt={c.title} width="400" height="300" loading="lazy" decoding="async" className="h-full w-full object-cover" />}
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          {c.year && !c.coverUrl ? <span className="chip bg-white text-ink-800">{c.year}</span> : <span />}
          {badge}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs text-ink-500">{c.subject}{c.coverUrl && c.year ? ` · ${c.year}` : ''}</p>
        <h3 className="mt-1 font-display text-base font-bold leading-snug text-ink-900">{c.title}</h3>
        {c.description && <p className="mt-1.5 line-clamp-2 text-xs leading-6 text-ink-600">{c.description}</p>}
        {owned ? null : price > 0 ? (
          <p className="mt-3 text-xs text-ink-600">ضمن اشتراك {plan ? planLabel(plan) : (c.year || 'السنة')}: <b className="text-brand-700">{plan ? planPrice(plan) : 'السعر عند المدرس'}</b></p>
        ) : (
          <p className="mt-3 flex items-baseline gap-2">
            <b className="text-emerald-700">مجاني</b>
            {c.discountPercent > 0 && <del className="text-xs text-ink-500">{fmtMoney(c.price)}</del>}
          </p>
        )}
        {children && <div className="mt-auto space-y-2 pt-4">{children}</div>}
      </div>
    </Card>
  )
}
