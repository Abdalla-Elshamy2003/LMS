import { ordinal } from '../../../components/bundles/bundleArt'
import { INK_ORDER, INK_TILE } from '../inks'

const PAID_STEPS = [
  ['حوّل سعر الباقة', 'بإنستاباي أو فودافون كاش على الأرقام اللي في صفحة الاشتراك.'],
  ['استلم كود الباقة', 'بعد تأكيد التحويل هيوصلك كود واحد يفتح كل المدرسين.'],
  ['كل مدرسينك في «باقتي»', 'حساب واحد وداشبورد واحدة فيها فيديوهات وكورسات المدرسين كلهم.'],
]
const FREE_STEPS = [
  ['اختار مدرسك', 'اتفرّج على فيديوهات مدرسين الباقة واختار اللي مرتاح لشرحه.'],
  ['ادخل مساحته', 'كل مدرس ليه مساحة خاصة فيها كل كورساته وتفاصيل الاشتراك.'],
  ['اشترك وابدأ', 'الكورس المجاني يتفتح فوراً، والمدفوع بيتفتح بكود من المدرس بعد الدفع.'],
]

/** How joining works, in order. The numbers are real steps, so they are shown. */
export default function JoinSteps({ paid }) {
  return (
    <section className="mx-auto max-w-6xl px-5 py-16 sm:py-24">
      <h2 className="text-3xl font-extrabold text-ink-900 sm:text-4xl">٣ خطوات وتبقى مع مدرسينك</h2>
      <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
        {(paid ? PAID_STEPS : FREE_STEPS).map(([title, text], i) => (
          <li key={title} className="flex gap-4 md:flex-col">
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full font-display text-2xl font-extrabold ${INK_TILE[INK_ORDER[i]]}`} aria-hidden="true">{ordinal(i)}</span>
            <div>
              <h3 className="text-xl font-bold text-ink-900">{title}</h3>
              <p className="mt-1.5 leading-relaxed text-ink-600">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
