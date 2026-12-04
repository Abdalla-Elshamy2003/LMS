import { GraduationCap, UserX, Users } from 'lucide-react'

/** What the page says at the top, by who is looking. */
export const PAGE_COPY = {
  admin: {
    title: 'وقّف أي مدرس أو طالب، وفكّ الحظر وقت ما تحب',
    description: 'المحظور مش بيقدر يدخل المنصة، ولما يحاول بيشوف السبب اللي كتبته. حظر المدرس بيوقف مساعدينه كمان، وطلابه بيفضلوا شغالين عادي.',
  },
  teacher: {
    title: 'وقّف أي طالب من طلابك، وفكّ الحظر وقت ما تحب',
    description: 'الطالب المحظور مش بيقدر يفتح مساحتك، ولما يحاول بيشوف السبب اللي كتبته. لو عنده مدرسين تانيين بيفضل شغال معاهم.',
  },
}

export const ADMIN_TABS = [
  { key: 'blocked', label: 'المحظورين دلوقتي', icon: UserX },
  { key: 'teachers', label: 'المدرسين', icon: GraduationCap },
  { key: 'students', label: 'الطلاب', icon: Users },
]

/** Head office lifts three kinds of block: a teacher's space, a student on the whole platform, or one seat with one teacher. */
export const liftUrl = (row) => (row.kind === 'TEACHER'
  ? `/admin/teachers/${row.academyId}/block`
  : row.kind === 'STUDENT' ? `/admin/students/${row.userId}/block` : `/admin/seats/${row.studentId}/block`)

export const blockedKindLabel = (row) => (row.kind === 'TEACHER'
  ? 'مدرس — محظور من المنصة كلها'
  : row.kind === 'STUDENT' ? 'طالب — محظور من المنصة كلها' : `طالب — محظور عند ${row.teacher} بس`)

/** What BlockDialog needs to block someone: { name, url, message, teacher?, note, after? }. */
export const blockTarget = {
  teacher: (t) => ({ name: t.name, url: `/admin/teachers/${t.academyId}/block`, message: 'platform', note: 'مساعدينه هيتوقفوا معاه، وطلابه بيفضلوا شغالين.' }),
  student: (s, after) => ({ name: s.fullName, url: `/admin/students/${s.userId}/block`, message: 'platform', note: 'مش هيقدر يفتح أي مدرس من مدرسينه.', after }),
  seat: (s, academy) => ({
    name: s.fullName, url: `/academies/${academy.id}/students/${s.studentId}/block`, message: 'teacher', teacher: academy.name,
    note: 'هيتقفل عنده مساحتك بس، ومدرسينه التانيين مش هيتأثروا.',
  }),
}

/** The message the blocked person reads when they try to get in. */
export const blockPreview = (target, reason) => (target?.message === 'teacher'
  ? `${target.teacher} وقّف حسابك عنده.\nالسبب: ${reason}`
  : `حسابك موقوف من إدارة المنصة.\nالسبب: ${reason}`)

export const REASON_MAX = 500
