import { useEffect, useState } from 'react'
import { Activity, CheckCircle2, DatabaseBackup, Mail, Send, TriangleAlert } from 'lucide-react'
import api from '../../lib/api'
import { fmtNum } from '../../lib/format'
import { reportError } from '../../lib/monitoring'
import { useAction, useResource } from '../../hooks/useResource'
import { ErrorState, Field, Skeleton, Tag } from '../../components/ui'
import { Ltr, Notice, PendingButton } from '../_shared'

const BACKUP_POLL_MS = 5000
const bytes = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} ميجا` : `${Math.max(1, Math.round(n / 1024))} كيلو`)
const when = (iso) => new Date(iso).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })

/**
 * Whether the platform's plumbing works: email (with a test message to any address), error reporting to Sentry,
 * and the nightly database backups — the newest one and how many are kept.
 */
export default function SystemHealth() {
  const { data: status, loading, error, reload } = useResource('/admin/system/status')
  const backupRunning = status?.backupJob?.running
  // While a backup runs, check back every few seconds so the result shows without a reload.
  useEffect(() => {
    if (!backupRunning) return undefined
    const t = setTimeout(reload, BACKUP_POLL_MS)
    return () => clearTimeout(t)
  }, [status, backupRunning, reload])

  if (!status) {
    return loading
      ? <div className="grid gap-6 lg:grid-cols-3" role="status" aria-label="جارٍ تحميل حالة النظام">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72 w-full" />)}</div>
      : <div className="card"><ErrorState message={error} onRetry={reload} /></div>
  }
  const { email, monitoring, backups, backupJob } = status
  const monitoringPartial = monitoring.backend || monitoring.frontend

  return (
    <div className="grid items-start gap-6 lg:grid-cols-3">
      <Subsystem icon={Mail} title="الإيميل" ok={email.ready} okText="شغال" badText="مش متظبط"
        hint={email.ready
          ? <>الإيميلات بتطلع من <Ltr className="font-semibold">{email.from}</Ltr> عن طريق {email.transport}: استعادة كلمة المرور، وكارت الطالب، والإشعارات.</>
          : 'الإيميلات مش بتتبعت. محتاج مفتاح Brevo API على السيرفر.'}>
        <TestEmail />
      </Subsystem>

      <Subsystem icon={Activity} title="رصد الأخطاء (Sentry)" ok={monitoring.backend && monitoring.frontend}
        okText="شغال" badText={monitoringPartial ? 'شغال جزئياً' : 'مش متظبط'}
        hint="أي خطأ يحصل عند طالب أو مدرس، على السيرفر أو في المتصفح، بيوصل لـ Sentry ويبعتلك إيميل.">
        <ul className="space-y-1.5 text-sm">
          <Check ok={monitoring.backend}>أخطاء السيرفر</Check>
          <Check ok={monitoring.frontend}>أخطاء المتصفح</Check>
        </ul>
        {monitoringPartial && <TestError />}
      </Subsystem>

      <Subsystem icon={DatabaseBackup} title="النسخ الاحتياطي" ok={backups.configured && backups.fresh}
        okText="شغال" badText={!backups.configured ? 'مش متظبط' : backups.count === 0 ? 'لسه ما اتعملش' : 'متأخر'}
        hint="نسخة كاملة من قاعدة البيانات كل ليلة الساعة ٤ الفجر، بتترجّع في قاعدة تجريبية للتأكد إنها سليمة، وبنحتفظ بآخر ٣٠ يوم.">
        <Notice tone="danger">{backups.error}</Notice>
        {backups.latest ? (
          <dl className="space-y-1.5 text-sm">
            <Fact label="آخر نسخة">{when(backups.latest.at)}</Fact>
            <Fact label="حجمها">{bytes(backups.latest.bytes)}</Fact>
            <Fact label="عدد النسخ المحفوظة">{fmtNum(backups.count)}</Fact>
          </dl>
        ) : backups.configured && !backups.error && <p className="text-sm text-ink-600">لسه مفيش نسخ. أول نسخة بتتعمل الليلة.</p>}
        {backups.latest && !backups.fresh && <Notice tone="danger">آخر نسخة أقدم من ٣٦ ساعة. النسخ الليلي وقف.</Notice>}
        {backupJob?.lastRun && (
          <Notice tone={backupJob.lastRun.ok ? 'success' : 'danger'}>
            <span dir="auto" className="font-normal">آخر تشغيل ({when(backupJob.lastRun.at)}): {backupJob.lastRun.ok ? 'نجح. ' : 'فشل. '}{backupJob.lastRun.message}</span>
          </Notice>
        )}
        <BackupNow job={backupJob} onStarted={reload} />
      </Subsystem>
    </div>
  )
}

function Subsystem({ icon: Icon, title, ok, okText, badText, hint, children }) {
  return (
    <section className="card space-y-4 p-5 sm:p-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="section-title flex items-center gap-2"><Icon size={18} aria-hidden="true" className="text-ink-600" />{title}</h3>
          <Tag tone={ok ? 'success' : 'warning'} icon={ok ? CheckCircle2 : TriangleAlert}>{ok ? okText : badText}</Tag>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-ink-600">{hint}</p>
      </div>
      {children}
    </section>
  )
}

function Check({ ok, children }) {
  const Icon = ok ? CheckCircle2 : TriangleAlert
  return (
    <li className={`flex items-center gap-2 ${ok ? 'text-emerald-800' : 'text-ink-600'}`}>
      <Icon size={15} aria-hidden="true" />{children}<span className="sr-only">{ok ? ': شغال' : ': مش متظبط'}</span>
    </li>
  )
}

function Fact({ label, children }) {
  return <div className="flex flex-wrap gap-x-2"><dt className="text-ink-600">{label}:</dt><dd className="font-semibold text-ink-900">{children}</dd></div>
}

/** Sends one deliberate error from the server and one from this browser, to see both arrive in Sentry. */
function TestError() {
  const [done, setDone] = useState('')
  const send = useAction(async () => {
    reportError(new Error('Sentry test from «حالة النظام» (browser) — not a real problem'))
    try { await api.post('/admin/system/test-error') } catch { /* the browser one still went */ }
  }, { onSuccess: () => setDone('اتبعت خطأين للتجربة (سيرفر ومتصفح). هتلاقيهم في Sentry خلال دقيقة، وهيوصلك إيميل بيهم.') })
  return (
    <div className="space-y-3">
      <PendingButton type="button" pending={send.pending} icon={Activity} onClick={() => send.run()} className="btn-soft">ابعت خطأ تجربة</PendingButton>
      <Notice tone="success">{done}</Notice>
    </div>
  )
}

/** Takes a backup now instead of waiting for the night (super admins only; the server says so otherwise). */
function BackupNow({ job, onStarted }) {
  const start = useAction(() => api.post('/admin/system/backup-now'), { onSuccess: onStarted })
  if (!job?.available) return <p className="text-xs text-ink-600">النسخ الاحتياطي مش متاح على السيرفر ده.</p>
  const working = start.pending || job.running
  return (
    <div className="space-y-3">
      <PendingButton type="button" pending={working} icon={DatabaseBackup} onClick={() => start.run()} className="btn-soft">
        {working ? 'بيتعمل نسخة دلوقتي...' : 'خد نسخة دلوقتي'}
      </PendingButton>
      <Notice tone="danger">{start.error}</Notice>
    </div>
  )
}

function TestEmail() {
  const [to, setTo] = useState('')
  const [result, setResult] = useState(null)
  const send = useAction((address) => api.post('/admin/system/test-email', { to: address }), {
    onSuccess: (data, address) => setResult(data.sent
      ? { ok: `اتبعتت رسالة تجربة لـ ${address}. شوف الـ Inbox (أو الـ Spam).` }
      : { error: data.error }),
  })
  const submit = (e) => { e.preventDefault(); setResult(null); send.run(to) }
  const failure = result?.error || send.error
  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex items-end gap-2">
        <Field label="ابعت رسالة تجربة" className="min-w-0 flex-1">
          {(p) => <input {...p} dir="ltr" type="email" required autoComplete="email" className="input" value={to} onChange={(e) => setTo(e.target.value)} placeholder="you@example.com" />}
        </Field>
        <PendingButton pending={send.pending} icon={Send} className="btn-primary shrink-0">ابعت</PendingButton>
      </div>
      <Notice tone="success">{result?.ok}</Notice>
      {failure && <Notice tone="danger"><span dir="auto">{failure}</span></Notice>}
    </form>
  )
}
