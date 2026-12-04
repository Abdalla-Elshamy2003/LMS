import { useEffect, useState } from 'react'
import { Clock, MapPin } from 'lucide-react'
import { qrDataUrl } from '../../lib/qr'
import { Spinner } from '../../components/ui'
import { Code } from './centerUi'
import { cardUrl } from './centerUtils'

export function useQr(token, width = 360) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let live = true
    if (!token) { setUrl(''); return undefined }
    qrDataUrl(cardUrl(token), { width }).then((u) => live && setUrl(u)).catch(() => {})
    return () => { live = false }
  }, [token, width])
  return url
}

/** CR80, the size a card print shop expects. The type below is sized for that paper, so it stays in physical units. */
const CARD_SIZE = { width: '85.6mm', height: '54mm', printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }
const QR_SIZE = { width: '28mm', height: '28mm' }

/**
 * A student's card, CR80 size (85.6 × 54 mm). It says, in print, what the QR stands for: the student, the teacher
 * and subject, the days and hour, the room, and the center.
 */
export default function CenterCard({ student, centerName }) {
  const qr = useQr(student.token)
  return (
    <div className="center-card relative flex shrink-0 overflow-hidden rounded-xl border border-ink-300 bg-white text-ink-900" style={CARD_SIZE} dir="rtl">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-1.5 bg-brand-700 px-3 py-1.5 text-white">
          <img src="/brand/droos-mark-192.png" alt="" width="16" height="16" className="h-4 w-4 rounded bg-white object-contain p-[1px]" />
          <span className="truncate font-display text-[10px] font-bold">{centerName}</span>
        </div>
        <div className="flex min-h-0 flex-1 flex-col justify-between px-3 pb-2 pt-1.5">
          <div className="min-w-0">
            <p className="truncate font-display text-[13px] font-extrabold leading-5">{student.name}</p>
            <p className="text-[9px] font-bold text-brand-700">كود الطالب <Code className="text-[10px]">{student.code}</Code></p>
          </div>
          <div className="space-y-[2px] text-[8.5px] leading-[13px] text-ink-700">
            <p className="truncate"><b className="text-ink-900">{student.teacherName}</b> · {student.subject}</p>
            <p className="flex items-center gap-1 truncate"><Clock size={8} className="shrink-0" aria-hidden="true" /> {student.daysLabel} · {student.timeLabel}</p>
            {(student.room || student.grade) && (
              <p className="flex items-center gap-1 truncate"><MapPin size={8} className="shrink-0" aria-hidden="true" /> {[student.room, student.grade].filter(Boolean).join(' · ')}</p>
            )}
          </div>
          <p className="text-[6.5px] text-ink-600">امسح الكود عند الباب لتسجيل الحضور · الكارت شخصي</p>
        </div>
      </div>
      <div className="grid w-[31mm] shrink-0 place-items-center border-s border-dashed border-ink-300 bg-ink-50 p-1.5">
        {qr ? <img src={qr} alt={`QR ${student.name}`} style={QR_SIZE} /> : <Spinner />}
      </div>
    </div>
  )
}
