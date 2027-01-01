import { canSell } from './bundleRules'
import { Notice } from '../_shared'

/** Why codes can't be made or a student subscribed yet, with the way to fix it. Nothing when the package can be sold. */
export default function SellBlocked({ bundle, needsPrice = false, onGo }) {
  const noTeacher = !bundle.members.some((m) => m.open)
  if (canSell(bundle) || (!needsPrice && !noTeacher)) return null
  return (
    <Notice tone="warning">
      {noTeacher ? 'الباقة لسه مفيهاش مدرس صفحته منشورة، فمش هتفتح حاجة للطالب. ' : 'حدد سعر الباقة الأول عشان تقدر تعمل أكواد. '}
      <button type="button" className="underline underline-offset-4" onClick={() => (noTeacher ? onGo('teachers', 'button') : onGo('details', '[data-field="price"]'))}>
        {noTeacher ? 'روح للمدرسين' : 'حدد السعر'}
      </button>
    </Notice>
  )
}
