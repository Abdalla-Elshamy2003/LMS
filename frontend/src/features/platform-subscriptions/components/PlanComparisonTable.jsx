import { BONUS_DAYS, PLANS, fmtPlanMoney, storageShort } from '../plans'

const CUSTOM = 'مخصص'
const BY_AGREEMENT = 'حسب الاتفاق'

/** Each row reads its cells from the catalogue so the table can never disagree with the cards. */
const ROWS = [
  { label: 'السعر الشهري', cell: (p) => (p.custom ? CUSTOM : fmtPlanMoney(p.monthlyPrice)) },
  { label: 'عدد المدرسين', cell: (p) => (p.custom ? CUSTOM : p.teacherLimit) },
  { label: 'الطلاب النشطون', cell: (p) => (p.custom ? CUSTOM : p.studentLimit) },
  { label: 'مساحة التخزين', cell: (p) => (p.custom ? 'مخصصة' : <span dir="ltr">{storageShort(p)}</span>) },
  { label: 'سعر الطالب الإضافي / شهر', cell: (p) => (p.custom ? BY_AGREEMENT : `${p.extraStudentPrice} ج.م`) },
  { label: 'مكافأة أول دفعة', cell: (p) => (p.custom ? BY_AGREEMENT : `+${BONUS_DAYS} يوم`), highlight: true },
]

/**
 * Side-by-side comparison of the plans. Hidden below `md`: on a phone the cards already carry every row, and a
 * five-column table would only scroll.
 */
export default function PlanComparisonTable({ plans = PLANS, className = '' }) {
  return (
    <div className={`card hidden overflow-x-auto p-0 md:block ${className}`}>
      <table className="w-full text-sm">
        <caption className="sr-only">مقارنة خطط اشتراك المنصة</caption>
        <thead>
          <tr className="bg-ink-50 text-xs text-ink-500">
            <th scope="col" className="px-6 py-4 text-right font-semibold">الميزة</th>
            {plans.map((p) => <th key={p.key} scope="col" className="px-6 py-4 text-center font-black text-ink-800"><span dir="ltr">{p.name}</span></th>)}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.label} className={`border-t border-ink-100 ${row.highlight ? 'bg-amber-50/60 font-bold text-amber-900' : 'text-ink-700'}`}>
              <th scope="row" className="px-6 py-3.5 text-right font-bold text-ink-800">{row.label}</th>
              {plans.map((p) => <td key={p.key} className="px-6 py-3.5 text-center tabular-nums">{row.cell(p)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
