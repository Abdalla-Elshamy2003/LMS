import { useEffect, useRef, useState } from 'react'
import { Award, Download } from 'lucide-react'
import { qrDataUrl } from '../lib/qr'
import { exportElementToPdfLandscape } from '../lib/pdf'
import { fmtDate } from '../lib/format'
import { BrandMark, LatinWordmark } from './Brand'
import { Spinner } from './ui'

/**
 * Renders a printable certificate design and offers a "Download PDF" button.
 * The PDF is produced by rasterizing this exact DOM (see lib/pdf.js) — the safest
 * route for perfectly-shaped Arabic text without backend font/RTL PDF plumbing.
 */
export default function CertificateCard({ cert }) {
  const ref = useRef(null)
  const [qr, setQr] = useState('')
  const [downloading, setDownloading] = useState(false)
  const [failed, setFailed] = useState(false)

  const verifyUrl = `${window.location.origin}/verify/${cert.verifyCode}`

  useEffect(() => {
    qrDataUrl(verifyUrl).then(setQr)
  }, [verifyUrl])

  const download = async () => {
    setDownloading(true)
    setFailed(false)
    try {
      await exportElementToPdfLandscape(ref.current, `شهادة-${cert.studentName}-${cert.serial}.pdf`)
    } catch {
      setFailed(true)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div ref={ref} className="relative mx-auto aspect-[1.42/1] w-full max-w-2xl overflow-hidden rounded-2xl border-[10px] border-double border-sun-500 bg-sun-50 p-6 text-center sm:p-8">
        <div className="pointer-events-none absolute inset-3 rounded-xl border border-sun-300" aria-hidden="true" />
        <div className="relative flex h-full flex-col items-center justify-between">
          <div className="flex items-center gap-2">
            <BrandMark />
            <span className="font-display text-lg font-extrabold text-brand-900">{cert.issuer || 'دروس'}</span>
          </div>

          <div>
            <Award size={40} className="mx-auto text-sun-600" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-sun-800">شهادة تقدير</p>
            <p className="mt-3 font-display text-2xl font-extrabold text-ink-900 sm:text-3xl">{cert.studentName}</p>
            <p className="mt-3 text-ink-700">
              {cert.courseTitle ? <>لإتمامه بنجاح كورس <span className="font-bold text-brand-800">{cert.courseTitle}</span></> : 'لتفوّقه وتميّزه الدراسي'}
            </p>
            {cert.grade && <p className="mt-1 font-bold text-emerald-700">التقدير: {cert.grade}</p>}
          </div>

          <div className="flex w-full items-end justify-between gap-3 text-[11px] text-ink-600">
            <div className="text-start">
              <p>تاريخ الإصدار: {fmtDate(cert.issuedAt)}</p>
              <p>الرقم التسلسلي: <bdi dir="ltr">{cert.serial}</bdi></p>
            </div>
            <div className="flex flex-col items-center gap-1 self-center">
              <LatinWordmark className="h-6" />
              <bdi dir="ltr" className="text-[11px] text-ink-500">droos.com.co</bdi>
            </div>
            {qr && (
              <div className="flex flex-col items-center gap-1">
                <img src={qr} alt="رمز QR للتحقق من الشهادة" width="64" height="64" className="h-16 w-16" />
                <span className="text-[11px] text-ink-500">امسح للتحقق</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {failed && <p role="alert" className="text-center text-sm font-semibold text-rose-700">الملف ما اتجهزش. جرّب تاني.</p>}
      <button type="button" onClick={download} disabled={downloading} aria-busy={downloading || undefined} className="btn-primary mx-auto flex">
        {downloading ? <><Spinner className="h-4 w-4 border-white/40 border-t-white" /> جارٍ التجهيز...</> : <><Download size={16} aria-hidden="true" /> تحميل PDF</>}
      </button>
    </div>
  )
}
