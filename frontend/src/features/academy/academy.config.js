import { LayoutTemplate, LockKeyhole, PlayCircle, UserCog, Users, Wallet } from 'lucide-react'
import { ADMIN_ROLES } from '../../lib/roles'

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024
export const MAX_POSTERS = 8
export const IMAGE_ACCEPT = 'image/png,image/jpeg'
export const USERNAME_PATTERN = '[A-Za-z0-9][A-Za-z0-9._-]{2,49}'
export const WORKSPACE_KEY = 'manarah_academy'

export const BLANK_ACCOUNT = { fullName: '', username: '', password: '', courseIds: [] }
export const BLANK_VIDEO = { title: '', description: '', url: '', poster: '', category: '' }
export const BLANK_ACADEMY = { name: '', slug: '', username: '', password: '' }
export const BLANK_CREDENTIALS = { username: '', password: '', email: '' }

/** Text fields of the teacher's public page: key, label, max length, and how the control is laid out. */
export const CONTENT_FIELDS = [
  { key: 'name', label: 'اسم المستر', max: 120, required: true },
  { key: 'tagline', label: 'اللقب والتخصص', max: 150, required: true },
  { key: 'subject', label: 'المادة', max: 100, required: true },
  { key: 'headline', label: 'العنوان الرئيسي', max: 220, required: true, wide: true },
  { key: 'description', label: 'نص الترحيب', max: 1500, required: true, wide: true, multiline: true },
  { key: 'aboutText', label: 'نبذة عن المستر', max: 3000, required: true, wide: true, multiline: true },
  { key: 'phone', label: 'رقم التواصل (اختياري)', max: 25, ltr: true },
]

export const PAYMENT_FIELDS = [
  { key: 'instapayNumber', label: 'رقم إنستاباي (اختياري)', max: 40 },
  { key: 'vodafoneCashNumber', label: 'رقم فودافون كاش (اختياري)', max: 40 },
]

export const NEW_ACADEMY_FIELDS = [
  { key: 'name', label: 'اسم المدرس' },
  { key: 'slug', label: 'رابط الصفحة', hint: 'مثال: ahmed-math', ltr: true },
  { key: 'username', label: 'اسم مستخدم المدرس', ltr: true },
  { key: 'password', label: 'كلمة المرور', hint: '10 أحرف على الأقل، تتضمن حرفًا ورقمًا', type: 'password', minLength: 10 },
]

const TABS = [
  { key: 'content', label: 'محتوى الصفحة', icon: LayoutTemplate },
  { key: 'videos', label: 'دروس الفيديو', icon: PlayCircle },
  { key: 'students', label: 'حسابات الطلاب والكورسات', icon: Users },
  { key: 'payments', label: 'الدفع وأكواد الاشتراك', icon: Wallet },
  { key: 'assistants', label: 'المساعدون', icon: UserCog, hide: ({ assistant }) => assistant },
  { key: 'credentials', label: 'دخول المدرس', icon: LockKeyhole, hide: ({ admin }) => !admin },
]

/** What this role may do on the page. The backend is the authority; this only decides what to show. */
export function academyAccess(role) {
  const admin = ADMIN_ROLES.includes(role)
  const assistant = role === 'ASSISTANT'
  return { admin, assistant, allowed: admin || role === 'TEACHER' || assistant }
}

export const tabsFor = (access) => TABS.filter((t) => !t.hide?.(access))
