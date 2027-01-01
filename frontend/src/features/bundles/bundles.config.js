import { KeyRound, Settings2, UserRound, Users } from 'lucide-react'

export const SECTIONS = { details: 'details', teachers: 'teachers', codes: 'codes', subscribers: 'subscribers' }
export const SECTION_ICON = { details: Settings2, teachers: UserRound, codes: KeyRound, subscribers: Users }

export const CODE_STATUS = {
  UNUSED: { label: 'متاح', tone: 'success' },
  USED: { label: 'اتستخدم', tone: 'brand' },
  REVOKED: { label: 'ملغي', tone: 'neutral' },
}

/** Filter chips for a list with a status: each with how many rows it holds in the whole package. */
export const statusOptions = (labels, counts = {}, fmt = String) => [
  { value: '', label: `الكل (${fmt(Object.values(counts).reduce((a, b) => a + b, 0))})` },
  ...Object.entries(labels).map(([value, label]) => ({ value, label: `${label} (${fmt(counts[value] || 0)})` })),
]

/** What a student needs to start, ready to paste in WhatsApp. */
export const codeMessage = (bundle, code, origin) =>
  `أهلاً بيك في «${bundle.name}».\nكود الباقة بتاعك: ${code}\nافتح ${origin}/packages/${bundle.slug}/checkout واكتب الكود، وكل مدرسين الباقة هيتفتحوا عندك.\nالكود بيشتغل مرة واحدة ولطالب واحد بس.`
