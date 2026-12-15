import { useCallback, useState } from 'react'
import { CheckCircle2, Clock3, Wallet } from 'lucide-react'
import { fmtMoney, fmtNum } from '../../lib/format'
import { useResource } from '../../hooks/useResource'
import { Skeleton, StatTile } from '../../components/ui'
import { DataTable, Ltr, Notice } from '../_shared'
import ConfirmByNumber from './ConfirmByNumber'
import PaymentMethods from './PaymentMethods'
import PaymentSubmissions from './PaymentSubmissions'

const moneyCell = (value) => <Ltr>{fmtMoney(value)}</Ltr>

const TEACHER_COLUMNS = [
  { key: 'teacher', header: 'المدرس', primary: true, sortable: true, cell: (t) => <span className="font-semibold text-ink-900">{t.teacher}</span> },
  { key: 'payments', header: 'عدد الدفعات', align: 'end', sortable: true, cell: (t) => fmtNum(t.payments) },
  { key: 'thisMonth', header: 'الشهر ده', align: 'end', sortable: true, sortValue: (t) => Number(t.thisMonth), cell: (t) => moneyCell(t.thisMonth) },
  { key: 'total', header: 'كله', align: 'end', sortable: true, sortValue: (t) => Number(t.total), cell: (t) => moneyCell(t.total) },
  { key: 'fees', header: 'رسوم التحويل', align: 'end', sortable: true, sortValue: (t) => Number(t.fees || 0), cell: (t) => moneyCell(t.fees || 0) },
  { key: 'teacherShare', header: 'حق المدرس', align: 'end', sortable: true, sortValue: (t) => Number(t.teacherShare ?? t.total), cell: (t) => <span className="font-bold text-ink-900">{moneyCell(t.teacherShare ?? t.total)}</span> },
]

/**
 * Head office's payments page. The platform takes the money: here it sets up how students pay (Vodafone Cash,
 * InstaPay, Fawry), checks each payment against its receipt, approves it — which starts the student's subscription —
 * or sends it back with a reason, and sees what it collected for each teacher.
 */
export default function PaymentsAdmin() {
  const summary = useResource('/admin/payments/summary')
  const [refresh, setRefresh] = useState(0)
  const reloadSummary = summary.reload
  const changed = useCallback(() => { setRefresh((n) => n + 1); reloadSummary() }, [reloadSummary])
  const totals = summary.data

  return (
    <div className="space-y-8">
      {totals ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatTile label="مستني المراجعة" value={totals.waiting} tone="sun" icon={Clock3} />
          <StatTile label="اتحصّل الشهر ده" value={totals.thisMonth} tone="success" icon={Wallet} format={moneyCell} />
          <StatTile label="اتحصّل كله" value={totals.total} tone="brand" icon={CheckCircle2} format={moneyCell} />
        </div>
      ) : summary.loading ? (
        <div className="grid gap-4 sm:grid-cols-3" role="status" aria-label="جارٍ تحميل ملخص المدفوعات">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-full" />)}
        </div>
      ) : (
        <Notice tone="warning">
          <span className="flex flex-wrap items-center gap-3">
            {summary.error}
            <button type="button" onClick={summary.reload} className="btn-ghost btn-sm">إعادة المحاولة</button>
          </span>
        </Notice>
      )}

      <ConfirmByNumber onChanged={changed} refresh={refresh} />
      <PaymentSubmissions refresh={refresh} onChanged={changed} />
      <PaymentMethods />

      {totals?.teachers?.length > 0 && (
        <section className="space-y-3">
          <h2 className="section-title">المحصّل لكل مدرس</h2>
          <DataTable caption="المحصّل لكل مدرس" columns={TEACHER_COLUMNS} rows={totals.teachers} rowKey={(t) => t.teacher} dense topic="payments" />
        </section>
      )}
    </div>
  )
}
