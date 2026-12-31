import { BONUS_DAYS, UNSTATED, extraStudentLabel, fmtPlanMoney, limitLabel, storageShort } from '../plans'

const CUSTOM = 'مخصص'
const BY_AGREEMENT = 'حسب الاتفاق'

/** Each row reads its cells from the catalogue so the table can never disagree with the cards. */
const ROWS = [
  { label: 'السعر الشهري', cell: (p) => (p.custom ? CUSTOM : p.monthlyPrice == null ? UNSTATED : fmtPlanMoney(p.monthlyPrice, p.currency)) },
  { label: 'عدد المدرسين', cell: (p) => (p.custom ? CUSTOM : limitLabel(p.teacherLimit)) },
  { label: 'الطلاب النشطون', cell: (p) => (p.custom ? CUSTOM : limitLabel(p.studentLimit)) },
  { label: 'مساحة التخزين', cell: (p) => (p.custom ? 'مخصصة' : <bdi>{storageShort(p)}</bdi>) },
  { label: 'سعر الطالب الإضافي / شهر', cell: (p) => (p.custom ? BY_AGREEMENT : extraStudentLabel(p)) },
  { label: 'مكافأة أول دفعة', cell: (p) => (p.custom ? BY_AGREEMENT : p.purchasable ? `+${BONUS_DAYS} يوم` : UNSTATED), highlight: true },
]

/**
 * Side-by-side comparison of the plans: a fixed feature-by-plan matrix on a public page, not a list of records, so it
 * stays a plain semantic table instead of DataTable. Hidden below `md`: on a phone the cards already carry every row.
 * `framed={false}` drops the card frame where the table already sits inside a card (the plan-change section).
 */
export default function PlanComparisonTable({ plans, className = '', framed = true }) {
  return (
    <div className={`${framed ? 'card ' : ''}hidden overflow-x-auto md:block ${className}`}>
      <table className="w-full text-sm">
        <caption className="sr-only">مقارنة خطط اشتراك المنصة</caption>
        <thead>
          <tr className="bg-ink-50 text-xs text-ink-600">
            <th scope="col" className="px-6 py-4 text-start font-semibold">الميزة</th>
            {plans.map((p) => <th key={p.id} scope="col" className="px-6 py-4 text-center font-display text-base font-extrabold text-ink-900"><bdi>{p.name}</bdi></th>)}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.label} className={`border-t border-ink-100 ${row.highlight ? 'bg-sun-50 font-bold text-sun-800' : 'text-ink-700'}`}>
              <th scope="row" className="px-6 py-3.5 text-start font-bold text-ink-800">{row.label}</th>
              {plans.map((p) => <td key={p.id} className="px-6 py-3.5 text-center tabular-nums">{row.cell(p)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
