import { Spinner } from '../../components/ui'

/**
 * CR80 (85.6 × 54 mm) — the standard PVC card size a print shop expects.
 * This markup is what gets printed: its size, layout and type are fixed on purpose. Do not restyle it with the app.
 */
export default function PrintCard({ student, qr }) {
  return (
    <div
      className="flex items-center gap-4 overflow-hidden rounded-xl border border-ink-200 bg-white p-4"
      style={{ width: '85.6mm', height: '54mm' }}
      dir="rtl"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <img src="/images/logo.png" alt="" className="h-7 w-7 object-contain" />
          <span className="font-brand text-xs font-bold text-ink-500">دروس</span>
        </div>
        <p className="mt-3 truncate text-base font-black text-ink-800">{student.fullName}</p>
        <p className="mt-1 text-[11px] text-ink-500">{student.code}</p>
        {student.grade && <p className="text-[10px] text-ink-400">{student.grade}</p>}
        <p className="mt-3 text-[8px] leading-4 text-ink-400">كارت الدخول والانصراف — يُمرَّر على القارئ عند الباب</p>
      </div>
      {qr ? <img src={qr} alt="" style={{ width: '32mm', height: '32mm' }} /> : <Spinner />}
    </div>
  )
}
