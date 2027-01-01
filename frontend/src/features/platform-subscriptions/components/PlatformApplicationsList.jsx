import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Eye } from 'lucide-react'
import { Tag } from '../../../components/ui'
import { useResource } from '../../../hooks/useResource'
import { fmtDate, fmtDateTime, fmtNum } from '../../../lib/format'
import { DataTable, FilterBar, FilterChips, FilterSelect, Ltr, useDebounced } from '../../_shared'
import { APPLICANT_TYPES, applicantType } from '../applicationFlow'
import { fmtPlanMoney } from '../plans'
import { APPLICATION_STATUS, FIRST_PAGE, SEARCH_MIN, adminReadError, applicationStatus, invoiceStatus, listParams, nextPage, previousPage, withFilter } from '../applications'

const TYPE_OPTIONS = [{ value: '', label: 'الكل' }, ...APPLICANT_TYPES.map((t) => ({ value: t.key, label: t.label }))]

const STATUS_OPTIONS = [{ value: '', label: 'كل الحالات' }, ...Object.entries(APPLICATION_STATUS).map(([value, s]) => ({ value, label: s.label }))]

const columns = (onOpen) => [
  {
    key: 'applicantName', header: 'المتقدم', primary: true,
    cell: (a) => <><span className="block font-semibold text-ink-900">{a.applicantName}</span><span className="block text-xs text-ink-500">{a.institutionName}</span></>,
  },
  { key: 'contact', header: 'التواصل', cell: (a) => <span className="flex flex-col gap-0.5 break-all text-xs"><Ltr>{a.email}</Ltr><Ltr>{a.phone}</Ltr></span> },
  { key: 'accountType', header: 'نوع الحساب', cell: (a) => applicantType(a.accountType)?.label || a.accountType },
  {
    key: 'plan', header: 'الخطة',
    cell: (a) => <><bdi className="font-semibold text-ink-900">{a.plan.name}</bdi><span className="block whitespace-nowrap text-xs text-ink-500">{fmtPlanMoney(a.plan.price, a.plan.currency)}</span></>,
  },
  { key: 'applicationStatus', header: 'الحالة', cell: (a) => { const s = applicationStatus(a.applicationStatus); return <Tag tone={s.tone}>{s.label}</Tag> } },
  {
    key: 'invoice', header: 'الفاتورة',
    cell: (a) => (
      <span className="flex flex-col items-start gap-1 text-xs">
        {a.invoiceExpired && a.invoiceStatus === 'UNPAID' ? <Tag tone="warning">منتهية الصلاحية</Tag> : <Tag tone={invoiceStatus(a.invoiceStatus).tone}>{invoiceStatus(a.invoiceStatus).label}</Tag>}
        {a.invoiceStatus === 'UNPAID' && <span className="text-ink-500">{a.invoiceExpired ? 'انتهت' : 'تنتهي'} {fmtDate(a.invoiceExpiresAt)}</span>}
      </span>
    ),
  },
  { key: 'submittedAt', header: 'التقديم', cell: (a) => <span className="whitespace-nowrap">{fmtDateTime(a.submittedAt)}</span> },
  {
    key: 'open', header: 'التفاصيل',
    cell: (a) => <button type="button" onClick={() => onOpen(a.id)} aria-label={`عرض طلب ${a.applicantName}`} className="btn-soft btn-sm whitespace-nowrap"><Eye size={14} aria-hidden="true" /> عرض</button>,
  },
]

/**
 * The platform's subscription applications (design 07), newest first, from the server a page at a time. Search and
 * filter run on the server; no totals are shown because the server sends none and a page is not a total.
 */
export default function PlatformApplicationsList({ onOpen }) {
  const [view, setView] = useState(FIRST_PAGE)
  const [typed, setTyped] = useState('')
  const q = useDebounced(typed.trim(), 350)
  useEffect(() => { setView((v) => (v.q === q ? v : withFilter(v, { q }))) }, [q])
  const { data, loading, error, status, reload } = useResource('/platform/admin/applications', { params: listParams(view) })
  const cols = useMemo(() => columns(onOpen), [onOpen])

  const page = view.cursors.length
  const filtered = Boolean(view.q || view.accountType || view.status)
  const clear = () => { setTyped(''); setView(FIRST_PAGE) }
  return (
    <div className="space-y-4">
      <FilterBar search={{ value: typed, onChange: setTyped, label: 'ابحث في طلبات الاشتراك', placeholder: 'ابحث بالاسم أو البريد أو رقم الطلب' }} active={filtered} onClear={clear}>
        <FilterChips label="نوع الحساب" value={view.accountType} onChange={(accountType) => setView((v) => withFilter(v, { accountType }))} options={TYPE_OPTIONS} />
        <FilterSelect label="حالة الطلب" value={view.status} onChange={(status) => setView((v) => withFilter(v, { status }))} options={STATUS_OPTIONS} />
      </FilterBar>
      {typed.trim().length > 0 && typed.trim().length < SEARCH_MIN && <p className="text-xs text-ink-500" role="status">اكتب حرفين على الأقل للبحث.</p>}
      {/* A failed refresh must not leave the previous filter's rows on screen as if they matched. */}
      <DataTable caption="طلبات اشتراك المنصة" columns={cols} rows={error ? [] : data?.items} loading={loading} error={error && adminReadError(status)} onRetry={reload}
        minWidth="min-w-[900px]" topic={filtered ? 'search' : 'messages'}
        empty={filtered ? { title: 'لا توجد طلبات مطابقة', hint: 'جرّب بحث أو فلتر تاني.' } : { title: 'لا توجد طلبات اشتراك بعد', hint: 'أي طلب يتبعت من صفحة التواصل هيظهر هنا.' }} />
      {(page > 1 || data?.nextCursor) && !error && (
        <nav aria-label="صفحات طلبات الاشتراك" className="flex items-center justify-end gap-2">
          <button type="button" className="btn-ghost" disabled={page === 1 || loading} onClick={() => setView(previousPage)}><ChevronRight size={18} aria-hidden="true" /> السابقة</button>
          <span className="text-sm font-semibold text-ink-700" aria-current="page">صفحة {fmtNum(page)}</span>
          <button type="button" className="btn-ghost" disabled={!data?.nextCursor || loading} onClick={() => setView((v) => nextPage(v, data.nextCursor))}>التالية <ChevronLeft size={18} aria-hidden="true" /></button>
        </nav>
      )}
    </div>
  )
}
