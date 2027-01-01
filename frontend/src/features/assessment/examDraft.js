const iso = (v) => (v ? new Date(v).toISOString() : null)

/** The wizard's form as the server's exam settings. */
export const examBody = (form) => ({
  courseId: Number(form.courseId), title: form.title.trim(), description: form.description || '',
  durationMinutes: Number(form.durationMinutes), passPercent: Number(form.passPercent),
  shuffleQuestions: form.shuffleQuestions, shuffleOptions: form.shuffleOptions, detectTabSwitch: form.detectTabSwitch,
  fullscreen: form.fullscreen, disableCopy: form.disableCopy, startAt: iso(form.startAt), endAt: iso(form.endAt),
  showResults: form.showResults, showCorrectAnswers: form.showCorrectAnswers,
})

/**
 * The same settings as a change to an exam already saved. A date the teacher emptied is cleared by name, since a null
 * means "leave it". Once students started (`frozen`) only what the server still accepts is sent.
 */
export function examPatch(form, { frozen = false, pdfKey = null, savedPdfKey = null } = {}) {
  const b = examBody(form)
  if (frozen) return { title: b.title, description: b.description, passPercent: b.passPercent, endAt: b.endAt,
    showResults: b.showResults, showCorrectAnswers: b.showCorrectAnswers, clearEnd: !form.endAt }
  return { ...b, clearStart: !form.startAt, clearEnd: !form.endAt,
    pdfKey: pdfKey && pdfKey !== savedPdfKey ? pdfKey : null, clearPdf: !pdfKey && !!savedPdfKey }
}

/** What stops a step from going on, or ''. Mirrors the server's own checks. */
export function detailsError(form, { frozen = false } = {}) {
  // An old exam may have no course; once it was sat, it can no longer be given one.
  if ((!form.courseId && !frozen) || !form.title.trim()) return 'اختر الكورس واكتب عنواناً للامتحان'
  if (!(Number(form.durationMinutes) >= 1 && Number(form.durationMinutes) <= 600)) return 'المدة من 1 إلى 600 دقيقة'
  if (form.passPercent === '' || !(Number(form.passPercent) >= 0 && Number(form.passPercent) <= 100)) return 'نسبة النجاح من 0 إلى 100'
  return ''
}

export function contentError(mode, form, { selected, hasPdf }) {
  if (mode === 'auto' && Number(form.easy) + Number(form.medium) + Number(form.hard) < 1) return 'اختر سؤالاً واحداً على الأقل للتوليد'
  if (mode === 'manual' && !selected.length) return 'أضف سؤالاً واحداً على الأقل من البنك'
  if (mode === 'manual' && selected.some((q) => !((q.pointsOverride ?? q.points) > 0))) return 'كل سؤال لازم تكون درجته أكبر من صفر'
  if (mode === 'pdf' && !hasPdf) return 'اختر ملف الامتحان'
  return ''
}

export function scheduleError(form, { isNew = false, now = Date.now() } = {}) {
  if (form.startAt && form.endAt && new Date(form.endAt) <= new Date(form.startAt)) return 'موعد الإغلاق يجب أن يأتي بعد الفتح'
  if (isNew && form.endAt && new Date(form.endAt) <= now) return 'موعد الإغلاق عدّى خلاص — اختار ميعاد جاي'
  return ''
}
