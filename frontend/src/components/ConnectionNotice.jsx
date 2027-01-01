import { RotateCw } from 'lucide-react'
import BoardNotice from './BoardNotice'
import { PendingButton } from '../features/_shared'

/** The server could not be reached while opening the app. The session is kept, so a retry is all it takes. */
export default function ConnectionNotice({ onRetry, pending }) {
  return (
    <BoardNotice title="مش قادرين نوصل للمنصة دلوقتي" text="حسابك زي ما هو ومش محتاج تسجّل دخول تاني. اتأكد من النت وجرّب تاني، ولو المشكلة عندنا هترجع خلال دقايق.">
      <PendingButton type="button" icon={RotateCw} pending={pending} onClick={onRetry}>جرّب تاني</PendingButton>
    </BoardNotice>
  )
}
