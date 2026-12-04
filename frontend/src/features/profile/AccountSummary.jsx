import { Mail, Phone, ShieldCheck, Pencil } from 'lucide-react'
import { HeroFact } from '../../components/ui'
import PageHero from '../../components/shell/PageHero'
import InfoItem from './InfoItem'

/** The page header for one's own account: name, role and the edit action. */
export function AccountHero({ profile, onEdit }) {
  return (
    <PageHero title={profile.fullName} description={profile.title || undefined}
      actions={<button type="button" onClick={onEdit} className="btn-primary"><Pencil size={16} aria-hidden="true" />تعديل الملف</button>}>
      <HeroFact icon={ShieldCheck} label="نوع الحساب" value={profile.roleArabic} />
    </PageHero>
  )
}

/** The account's contact details, and a teacher's subjects and hours. */
export default function AccountSummary({ profile }) {
  return (
    <section className="card p-5 sm:p-6" aria-label="بيانات الحساب">
      <dl className="grid gap-4 sm:grid-cols-3">
        <InfoItem icon={Mail} label="البريد الإلكتروني" value={profile.email} ltr />
        <InfoItem icon={Phone} label="رقم الهاتف" value={profile.phone || 'أضف رقم هاتفك'} ltr={Boolean(profile.phone)} />
        <InfoItem icon={ShieldCheck} label="نوع الحساب" value={profile.roleArabic} />
      </dl>

      {profile.role === 'TEACHER' && (
        <dl className="mt-5 grid gap-4 rounded-2xl bg-ink-50 p-5 sm:grid-cols-2">
          <div><dt className="text-xs font-semibold text-ink-500">المواد والتخصصات</dt><dd className="mt-1 font-bold text-ink-800">{profile.subjects || 'أضف تخصصاتك'}</dd></div>
          <div><dt className="text-xs font-semibold text-ink-500">المواعيد</dt><dd className="mt-1 font-bold text-ink-800">{profile.schedule || 'أضف مواعيدك'}</dd></div>
          {profile.bio && <p className="max-w-prose text-sm leading-7 text-ink-600 sm:col-span-2">{profile.bio}</p>}
        </dl>
      )}
    </section>
  )
}
