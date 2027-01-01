import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Check, FileText, MessageCircle, RotateCw, Smartphone } from 'lucide-react'
import PageHero from '../components/marketing/PageHero'
import Pinned from '../components/board/Pinned'
import { ErrorState, PageLoader, Tag } from '../components/ui'
import { useResource } from '../hooks/useResource'
import { usePageMeta } from '../lib/seo'
import { fmtDate, fmtDateTime } from '../lib/format'
import MarketingPage from '../features/marketing/MarketingPage'
import { WHATSAPP_HREF } from '../features/marketing/contactChannels'
import { fmtPlanMoney } from '../features/platform-subscriptions/plans'
import { applicationStatus, invoiceStatus } from '../features/platform-subscriptions/applications'
import { forgetApplication, readApplication, trackingProblem } from '../features/platform-subscriptions/applicationFlow'
import { trackingClient } from '../features/platform-subscriptions/applicationsApi'

function Fact({ label, children }) {
  return <div><dt className="text-xs text-ink-500">{label}</dt><dd className="mt-0.5 font-bold text-ink-900">{children}</dd></div>
}

function Panel({ icon: Icon, title, children }) {
  return (
    <section className="rounded-2xl border border-ink-200 p-5">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink-900"><Icon size={18} className="text-brand-700" aria-hidden="true" /> {title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

/** A panel's own load states, so an invoice outage never hides the application itself. */
function PanelBody({ resource, children }) {
  if (resource.data) return children(resource.data)
  if (resource.loading) return <PageLoader />
  return <ErrorState message={trackingProblem(resource.status).message} onRetry={resource.reload} />
}

function Invoice({ invoice }) {
  const status = invoiceStatus(invoice.invoiceStatus)
  return (
    <>
      <dl className="grid grid-cols-2 gap-4 text-sm">
        <Fact label="المبلغ"><bdi>{fmtPlanMoney(invoice.amount, invoice.currency)}</bdi></Fact>
        <Fact label="حالة الفاتورة"><Tag tone={invoice.expired ? 'warning' : status.tone}>{invoice.expired ? 'انتهت صلاحيتها' : status.label}</Tag></Fact>
        <Fact label="تاريخ الإصدار">{fmtDate(invoice.issuedAt)}</Fact>
        <Fact label="تاريخ الانتهاء">{fmtDate(invoice.expiresAt)}</Fact>
      </dl>
      {invoice.expired && (
        <p role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> صلاحية الفاتورة خلصت. طلبك لسه مسجل؛ تواصل معنا قبل أي تحويل.
        </p>
      )}
    </>
  )
}

/** Payment instructions as the server gives them. While it says UNAVAILABLE there is no account to pay and no upload. */
function Payment({ payment, onRetry }) {
  if (payment.availability !== 'UNAVAILABLE' && payment.instructions?.length > 0) {
    return (
      <ul className="space-y-3 text-sm leading-7 text-ink-700">
        {payment.instructions.map((item, i) => <li key={i}><b className="block text-ink-900"><bdi>{item.method}</bdi></b><span className="whitespace-pre-line">{item.text}</span></li>)}
      </ul>
    )
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ink-50 p-4">
      <p className="text-sm leading-6 text-ink-700"><b className="block text-ink-900">تعليمات الدفع غير متاحة حالياً</b>ما تحوّلش أي مبلغ لحد ما تظهر هنا.</p>
      <button type="button" onClick={onRetry} className="btn-soft btn-sm"><RotateCw size={14} aria-hidden="true" /> إعادة المحاولة</button>
    </div>
  )
}

function NoAccess({ title, children }) {
  return (
    <div className="flex flex-col items-center py-8 text-center">
      <h2 className="font-display text-2xl font-extrabold text-ink-900">{title}</h2>
      <p className="mt-2 max-w-md leading-7 text-ink-600">{children}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <a href={WHATSAPP_HREF} target="_blank" rel="noreferrer" className="btn-primary"><MessageCircle size={16} aria-hidden="true" /> تواصل واتساب</a>
        <Link to="/plans" className="btn-soft">خطط الاشتراك</Link>
      </div>
    </div>
  )
}

function Tracking({ saved, onForget }) {
  const client = useMemo(() => trackingClient(saved.accessToken), [saved.accessToken])
  const base = `/platform/applications/${saved.publicRef}`
  const application = useResource(base, { client })
  const invoice = useResource(`${base}/invoice`, { client })
  const payment = useResource(`${base}/payment-instructions`, { client })
  const all = [application, invoice, payment]
  const refresh = () => all.forEach((r) => r.reload())

  if (all.some((r) => r.status === 401)) {
    return <NoAccess title="مش قادرين نفتح الطلب من هنا">{trackingProblem(401).message} ده مش معناه إن الطلب أو الفاتورة اتلغوا. ابعتلنا رقم الطلب <bdi dir="ltr" className="break-all font-mono font-bold">{saved.publicRef}</bdi> ونراجعه معاك.</NoAccess>
  }
  if (!application.data) {
    return application.loading ? <PageLoader /> : <ErrorState message={trackingProblem(application.status).message} onRetry={refresh} />
  }
  const a = application.data
  const status = applicationStatus(a.applicationStatus)
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-mint-500 text-white"><Check size={24} aria-hidden="true" /></span>
          <div>
            <h2 className="font-display text-2xl font-extrabold text-ink-900">استلمنا طلبك</h2>
            <p className="text-sm text-ink-600">وصلنا {fmtDateTime(a.submittedAt)}</p>
          </div>
        </div>
        <button type="button" onClick={refresh} disabled={all.some((r) => r.loading)} className="btn-soft btn-sm"><RotateCw size={14} aria-hidden="true" /> تحديث الحالة</button>
      </div>
      {application.error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700">{trackingProblem(application.status).message} البيانات المعروضة من آخر تحديث.</p>}

      <dl className="grid gap-4 rounded-2xl bg-ink-50 p-5 text-sm sm:grid-cols-2">
        <div className="sm:col-span-2"><Fact label="رقم الطلب"><bdi dir="ltr" className="select-all break-all font-mono">{a.publicRef}</bdi></Fact></div>
        <Fact label="الخطة"><bdi>{a.plan?.name}</bdi></Fact>
        <Fact label="حالة الطلب"><Tag tone={status.tone}>{status.label}</Tag></Fact>
      </dl>

      <Panel icon={FileText} title="الفاتورة"><PanelBody resource={invoice}>{(data) => <Invoice invoice={data} />}</PanelBody></Panel>
      <Panel icon={Smartphone} title="الدفع"><PanelBody resource={payment}>{(data) => <Payment payment={data} onRetry={payment.reload} />}</PanelBody></Panel>

      <p className="text-xs leading-6 text-ink-500">مفيش حساب بيتفعّل قبل مراجعة الدفع. احتفظ برقم الطلب. تقدر ترجع للصفحة دي من نفس الجهاز والمتصفح في أي وقت.{' '}
        <button type="button" onClick={onForget} className="font-semibold text-brand-700 underline underline-offset-2">إزالة الطلب من الجهاز ده</button> لو الجهاز مش بتاعك.</p>
    </div>
  )
}

/**
 * Tracking a subscription application (designs 05 and 06): only what the server states, starting with "received". The
 * access token comes from this device's storage, never from the URL.
 */
export default function ApplicationStatus() {
  usePageMeta({ title: 'متابعة طلب الاشتراك', path: '/application-status', noindex: true })
  const [saved, setSaved] = useState(() => readApplication())
  return (
    <MarketingPage>
      <PageHero title="متابعة" highlight="طلب الاشتراك" subtitle="حالة طلبك وفاتورتك زي ما هي مسجلة عندنا." />
      <section className="mx-auto max-w-3xl px-5 pb-20 pt-14">
        <Pinned magnet="blue" className="p-6 sm:p-8">
          {saved
            ? <Tracking saved={saved} onForget={() => { forgetApplication(); setSaved(null) }} />
            : <NoAccess title="مفيش طلب محفوظ هنا">المتابعة بتفتح من نفس الجهاز والمتصفح اللي قدمت منه الطلب. لو غيّرته، ابعتلنا رقم الطلب أو البريد اللي سجلت بيه ونراجعه معاك.</NoAccess>}
        </Pinned>
      </section>
    </MarketingPage>
  )
}
