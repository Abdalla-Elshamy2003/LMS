export const withOptions = (type) => ['MCQ', 'TRUE_FALSE', 'MULTI_SELECT'].includes(type)

export const clock = (s) => (s == null ? 'نهاية الدرس' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`)

const DIGITS = '٠١٢٣٤٥٦٧٨٩'

/** "3:20", "1:02:05" or "200" in seconds; null for an empty value (the end-of-lesson test), NaN for anything else. */
export function parseClock(value) {
  const text = (value || '').trim().replace(/[٠-٩]/g, (d) => DIGITS.indexOf(d))
  if (!text) return null
  if (!/^\d{1,5}(:[0-5]?\d){0,2}$/.test(text)) return NaN
  return text.split(':').reduce((total, part) => total * 60 + Number(part), 0)
}

const byTime = (a, b) => a.atSeconds - b.atSeconds

/** The earliest timed question the playhead has reached and the student has not met yet, seeking included. */
export const dueAt = (checkpoints, met, seconds) =>
  checkpoints.filter((c) => c.atSeconds != null && !met.has(c.id) && seconds >= c.atSeconds).sort(byTime)[0] || null

/** What is left when the video ends: timed questions that were jumped over, then the end-of-lesson test. */
export const leftAtEnd = (checkpoints, met) => {
  const left = checkpoints.filter((c) => !met.has(c.id))
  return [...left.filter((c) => c.atSeconds != null).sort(byTime), ...left.filter((c) => c.atSeconds == null)]
}
