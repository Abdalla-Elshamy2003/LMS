import { Mail, Phone, ShieldCheck, Pencil } from 'lucide-react'
import { Avatar, Tag } from '../../components/ui'
import InfoItem from './InfoItem'

/** The account's identity: photo, name, role and contact details, with the edit action. */
export default function AccountSummary({ profile, onEdit }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={profile.fullName} src={profile.photoUrl} size={88} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="page-title">{profile.fullName}</h2>
            <Tag tone="brand">{profile.roleArabic}</Tag>
          </div>
          <p className="mt-1 truncate text-sm text-ink-600">{profile.title || <bdi dir="ltr">{profile.email}</bdi>}</p>
        </div>
        <button type="button" onClick={onEdit} className="btn-primary w-full sm:w-auto"><Pencil size={16} aria-hidden="true" />تعديل الملف</button>
      </div>

      <dl className="mt-6 grid gap-4 border-t border-ink-100 pt-5 sm:grid-cols-3">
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
