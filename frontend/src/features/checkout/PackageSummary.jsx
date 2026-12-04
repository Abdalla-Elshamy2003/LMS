import { BookOpen, Users } from 'lucide-react'
import { Avatar } from '../../components/ui'
import Money from './Money'

const count = (n) => Number(n || 0).toLocaleString('ar-EG')

/** What is being bought: the package, the teachers in it and the single price that opens all of them. */
export default function PackageSummary({ pkg }) {
  const members = pkg.members || []
  const price = Number(pkg.price || 0), value = Number(pkg.coursesValue || 0)
  const courseCount = members.reduce((n, m) => n + (m.teacher?.courses?.length || 0), 0)
  return (
    <section aria-label="ملخص الطلب" className="ink-field rounded-3xl p-5 sm:p-6">
      <h2 className="text-2xl font-extrabold leading-snug">{pkg.name}</h2>
      {pkg.tagline && <p className="mt-1 text-sm text-brand-100">{pkg.tagline}</p>}
      <ul className="mt-5 space-y-2">
        {members.map((m, i) => (
          <li key={m.id ?? i} className="flex items-center gap-3 rounded-xl bg-white/10 p-2">
            <Avatar name={m.name || m.subject} src={m.photoUrl} size={40} color="bg-white/20" className="object-top" />
            <span className="min-w-0 flex-1"><b className="block truncate text-sm font-semibold">{m.name || m.subject}</b>{m.name && <span className="text-xs text-brand-100">{m.subject}</span>}</span>
            {m.teacher?.courses?.length > 0 && <span className="shrink-0 text-xs text-brand-100">{count(m.teacher.courses.length)} كورس</span>}
          </li>
        ))}
      </ul>
      <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-brand-100">
        <span className="inline-flex items-center gap-1.5"><Users size={15} aria-hidden="true" /> {count(members.length)} مدرسين</span>
        {courseCount > 0 && <span className="inline-flex items-center gap-1.5"><BookOpen size={15} aria-hidden="true" /> {count(courseCount)} كورس</span>}
      </p>
      <div className="mt-4 flex items-end justify-between gap-3 border-t border-white/20 pt-4">
        <span className="text-sm font-semibold text-brand-100">سعر الباقة</span>
        <span className="text-end">
          {value > price && <del className="block text-xs text-brand-100"><Money value={value} /></del>}
          {price > 0 ? <Money value={price} className="font-display text-3xl font-extrabold" /> : <b className="font-display text-2xl font-extrabold">قريباً</b>}
        </span>
      </div>
    </section>
  )
}
