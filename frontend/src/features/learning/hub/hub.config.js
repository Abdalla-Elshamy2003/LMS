import { BookOpen, CheckCircle2, Files, Layers, Video } from 'lucide-react'

export const HUB_FILTERS = [
  { key: 'all', label: 'كل المحتوى', test: () => true },
  { key: 'videos', label: 'فيه فيديوهات', test: (c) => c.videoCount > 0 },
  { key: 'files', label: 'فيه ملفات', test: (c) => c.fileCount > 0 },
]

/** Banner and heading wording per audience. Anyone who is not a student or a teacher reads the staff copy. */
export const HUB_COPY = {
  STUDENT: {
    title: 'كل درس، يقرّبك من حلمك.',
    description: 'شاهد شرح مدرسك، حمّل ملفات الدروس، وكمّل رحلتك من المكان اللي وقفت عنده.',
    heading: 'مكتبة تعلّمك', sub: 'الشرح والملفات، مرتّبة كورس بكورس',
    emptyTitle: 'رحلتك لسه بتبدأ', emptyHint: 'الكورسات المسجّل فيها هتظهر هنا مع دروس وملفات مدرسك.',
  },
  TEACHER: { title: 'ألهم طلابك. واصنع درسهم القادم.' },
  STAFF: {
    title: 'المحتوى، المدرسون، والطلاب. صورة كاملة.',
    description: 'نظّم الفصول، أضف الفيديوهات وملفات الشرح، وتابع الدروس التي أكملها كل طالب.',
    heading: 'استوديو المحتوى', sub: 'اختر كورساً لإدارة دروسه ومتابعة طلابه',
    emptyTitle: 'ابدأ بأول كورس', emptyHint: 'أضف كورساً ثم أنشئ فصوله ودروسه من صفحة الكورسات.',
  },
}
export const hubCopy = (role) => ({ ...HUB_COPY.STAFF, ...(HUB_COPY[role] || {}) })

export function hubTotals(courses, student) {
  const sum = (key) => courses.reduce((n, c) => n + c[key], 0)
  return [
    { icon: BookOpen, tone: 'brand', value: courses.length, label: student ? 'كورساتي' : 'الكورسات' },
    { icon: Video, tone: 'grape', value: sum('videoCount'), label: 'فيديو تعليمي' },
    { icon: Files, tone: 'mint', value: sum('fileCount'), label: 'ملف ومصدر' },
    student
      ? { icon: CheckCircle2, tone: 'success', value: sum('completedCount'), label: 'درس مكتمل' }
      : { icon: Layers, tone: 'sun', value: sum('lessonCount'), label: 'درس منظّم' },
  ]
}
