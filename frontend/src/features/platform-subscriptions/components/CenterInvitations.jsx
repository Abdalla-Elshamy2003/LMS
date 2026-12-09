import { Building2, Check, Lock, X } from 'lucide-react'
import { fmtDate } from '../../../lib/format'
import { CENTER_MEMBERSHIP_CAPABILITIES, pendingInvitations } from '../membership'
import { StatusChip } from './ApplicationPrimitives'

/**
 * «طلبات انضمام من سناتر» on a teacher's dashboard (design 24). `invitations` is the server's list of requests
 * addressed to the signed-in teacher (the server scopes it; the page never filters by id), null while no endpoint
 * exists. A request is never treated as a membership; accept and reject stay disabled until a secure endpoint
 * exists and show no outcome without a confirmed server response. `memberships` lists the centers the server says
 * the teacher already teaches in; the teacher's own academy is always theirs.
 */
export default function CenterInvitations({ invitations = null, memberships = null }) {
  const pending = pendingInvitations(invitations)
  const { canRespond, reason } = CENTER_MEMBERSHIP_CAPABILITIES
  return (
    <section className="card p-5 sm:p-6" aria-labelledby="center-invitations-title">
      <h3 id="center-invitations-title" className="flex items-center gap-2 text-base font-extrabold text-ink-800">
        <Building2 size={18} className="text-brand-600" aria-hidden="true" /> طلبات انضمام من سناتر
        {pending?.length > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{pending.length}</span>}
      </h3>
      <p className="mt-1 text-xs text-ink-400">تقدر تدرّس في أكتر من سنتر. كل سنتر بيشوف مجموعاته وطلابه بس.</p>
      <div className="mt-4">
        {pending == null ? (
          <p className="rounded-2xl bg-ink-50 p-4 text-center text-sm text-ink-500">طلبات الانضمام غير متاحة حالياً، وتظهر هنا بعد ربط الواجهة الخلفية.</p>
        ) : pending.length === 0 ? (
          <p className="rounded-2xl bg-ink-50 p-4 text-center text-sm text-ink-500">مفيش طلبات انضمام دلوقتي.</p>
        ) : (
          <ul className="space-y-3">
            {pending.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-100 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-sky-50 text-sky-700"><Building2 size={18} aria-hidden="true" /></span>
                  <div className="min-w-0">
                    <p className="font-extrabold text-ink-800">{inv.centerName} عايز يضيفك كمدرس{inv.subject && <> {inv.subject}</>}</p>
                    <p className="mt-0.5 text-xs text-ink-400">
                      {inv.centerPercent != null && <>نسبة السنتر من الحصة {inv.centerPercent}% · </>}
                      {inv.sentBy && <>أرسله {inv.sentBy} · </>}
                      {inv.sentAt && fmtDate(inv.sentAt)}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn-ghost" disabled={!canRespond} title={canRespond ? undefined : reason}><X size={16} aria-hidden="true" /> رفض</button>
                  <button type="button" className="btn-primary" disabled={!canRespond} title={canRespond ? undefined : reason}><Check size={16} aria-hidden="true" /> موافق</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-ink-500">
        <span className="font-bold">بتدرّس دلوقتي في:</span>
        <StatusChip tone="brand">أكاديميتك على دروس</StatusChip>
        {Array.isArray(memberships)
          ? memberships.map((m) => <StatusChip key={m.id ?? m.centerName}>{m.centerName}</StatusChip>)
          : <span className="text-ink-400">السناتر التانية: غير متاح حالياً</span>}
      </div>
      {!canRespond && <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-400"><Lock size={12} aria-hidden="true" /> الموافقة والرفض {reason}.</p>}
    </section>
  )
}
