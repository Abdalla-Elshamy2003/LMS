import { useCallback, useState } from 'react'
import { LogIn, LogOut } from 'lucide-react'
import api from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { isStaff } from '../../lib/roles'
import { fmtDateTime } from '../../lib/format'
import { useAction } from '../../hooks/useResource'
import { Spinner } from '../../components/ui'

/**
 * Shown only to a signed-in staff member who scanned a valid student's QR: the same scan now opens the
 * public page for everyone, so recording the door entry/exit is an explicit tap here instead of an
 * automatic side effect of opening a link. The server still authorizes the call and picks IN vs OUT.
 */
export default function StaffGateAction({ token }) {
  const { user } = useAuth()
  const [result, setResult] = useState(null)
  const record = useAction(useCallback(() => api.post(`/gate/scan/${encodeURIComponent(token)}`), [token]), { onSuccess: setResult })

  if (!user || !isStaff(user.role)) return null
  const Direction = result?.direction === 'IN' ? LogIn : LogOut

  return (
    <div className="mt-5 border-t border-ink-200 pt-5">
      {result ? (
        <p role="status" className="flex items-center justify-center gap-2 text-sm font-bold text-emerald-700">
          <Direction size={18} aria-hidden="true" />
          {result.message} · {fmtDateTime(result.at)}
        </p>
      ) : (
        <button type="button" className="btn-primary btn-lg w-full" onClick={() => record.run()} disabled={record.pending} aria-busy={record.pending || undefined}>
          {record.pending ? <><Spinner className="h-5 w-5 border-white/40 border-t-white" /> جارٍ التسجيل…</> : 'تسجيل دخول / خروج الطالب'}
        </button>
      )}
      {record.error && <p role="alert" className="mt-2 text-center text-sm font-semibold text-rose-700">{record.error}</p>}
    </div>
  )
}
