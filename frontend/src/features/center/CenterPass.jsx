import { Link, useParams, useSearchParams } from 'react-router-dom'
import { MapPin, Phone as PhoneIcon } from 'lucide-react'
import { publicApi } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { usePageMeta } from '../../lib/seo'
import { useResource } from '../../hooks/useResource'
import { Resource, Skeleton } from '../../components/ui'
import { BrandMark } from '../../components/Brand'
import { Notice, Phone } from './centerUi'
import PassAttendance from './PassAttendance'
import PassBooks from './PassBooks'
import PassCard from './PassCard'
import PassDeskScan from './PassDeskScan'

/**
 * Where a center student's QR lands. The student (or a parent) sees the card, the attendance and the books to
 * reserve — no login. When the center itself opens the link while signed in (a phone's camera at the door), the
 * visit also records the attendance, with an undo.
 */
export default function CenterPass() {
  usePageMeta({ title: 'كارت الطالب', noindex: true })
  const { token } = useParams()
  const [params] = useSearchParams()
  const { user, loading } = useAuth()
  // The center's own "open the card page" link carries ?view: looking at a card is not the student arriving.
  const preview = params.has('view')
  const pass = useResource(`/center-pass/${token}`, { client: publicApi })
  const atDesk = !loading && user?.role === 'CENTER_ADMIN'
  const center = pass.data

  return (
    <div className="board min-h-screen" dir="rtl">
      <header className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandMark size="md" />
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-bold leading-tight text-ink-900">{center?.centerName || 'كارت الطالب'}</p>
            {center?.centerName && <p className="text-xs text-ink-600">كارت الطالب</p>}
          </div>
        </div>
        {center?.centerPhone && (
          <a href={`tel:${center.centerPhone}`} className="btn-ghost px-4" aria-label={`اتصل بالسنتر ${center.centerPhone}`}>
            <PhoneIcon size={16} aria-hidden="true" /> <Phone value={center.centerPhone} />
          </a>
        )}
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-12 pt-3">
        {atDesk && !preview && <PassDeskScan token={token} onRecorded={pass.reload} />}
        {atDesk && preview && <Notice tone="info">معاينة الكارت — الحضور بيتسجل بس لما الكارت يتمسح عند الباب.</Notice>}

        <Resource resource={pass} skeleton={<PassSkeleton />}>
          {(data) => (
            <>
              <PassCard pass={data} token={token} />
              <PassAttendance pass={data} />
              <PassBooks pass={data} token={token} reload={pass.reload} />
              <footer className="pt-2 text-center text-xs text-ink-600">
                {data.centerAddress && <p className="mb-1 flex items-center justify-center gap-1"><MapPin size={13} aria-hidden="true" /> {data.centerAddress}</p>}
                <p>بتشتغل على <Link to="/" className="font-brand font-bold text-brand-700 underline">دروس</Link></p>
              </footer>
            </>
          )}
        </Resource>
      </main>
    </div>
  )
}

function PassSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="جارٍ التحميل">
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  )
}
