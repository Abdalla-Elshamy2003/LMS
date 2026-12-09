import { CheckCircle2, Circle, History } from 'lucide-react'
import { fmtDateTime } from '../../../lib/format'
import { AUDIT_STEPS, BACKEND_PENDING_NOTE, UNAVAILABLE } from '../applications'

/**
 * The review timeline. The only event with a real source is the submission (the lead's createdAt); every later
 * step reads "unavailable" until the backend audit endpoint exists. A step is never shown as pending or done
 * on the UI's own authority.
 */
export default function ApplicationAuditHistory({ lead, events = null }) {
  const byKey = Object.fromEntries((events || []).map((e) => [e.key, e]))
  return (
    <section className="card p-5">
      <h3 className="flex items-center gap-2 font-extrabold text-ink-800"><History size={18} className="text-brand-600" aria-hidden="true" /> سجل التدقيق</h3>
      <ol className="mt-4 space-y-4">
        {AUDIT_STEPS.map((step) => {
          const event = step.key === 'received' ? { at: lead.createdAt, actor: 'من الموقع' } : byKey[step.key]
          return (
            <li key={step.key} className="flex items-start gap-3">
              <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${event ? 'bg-emerald-50 text-emerald-600' : 'bg-ink-50 text-ink-300'}`}>
                {event ? <CheckCircle2 size={16} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}
              </span>
              <div>
                <p className={`text-sm font-bold ${event ? 'text-ink-800' : 'text-ink-400'}`}>{step.label}</p>
                <p className="text-xs text-ink-400" title={event ? undefined : BACKEND_PENDING_NOTE}>
                  {event ? `${fmtDateTime(event.at)} · ${event.actor}` : UNAVAILABLE}
                </p>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
