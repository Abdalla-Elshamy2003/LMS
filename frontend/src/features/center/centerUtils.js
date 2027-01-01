import { fmtMoney } from '../../lib/format'

/** Days as the backend stores them (0 = Sunday … 6 = Saturday), listed from Saturday like the Egyptian week. */
export const DAYS = [
  { value: 6, label: 'السبت' }, { value: 0, label: 'الأحد' }, { value: 1, label: 'الاثنين' }, { value: 2, label: 'الثلاثاء' },
  { value: 3, label: 'الأربعاء' }, { value: 4, label: 'الخميس' }, { value: 5, label: 'الجمعة' },
]

/** The link inside a student's QR: it opens their card's page, and a signed-in center that opens it records attendance. */
export const cardUrl = (token) => `${window.location.origin}/c/${token}`

/** Today in Cairo as yyyy-MM-dd — the center's "today", wherever the browser is. */
export const cairoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date())

export const shiftDay = (iso, days) => {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function fmtDay(iso, withWeekday = true) {
  if (!iso) return ''
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('ar-EG', {
    timeZone: 'UTC', day: 'numeric', month: 'long', ...(withWeekday ? { weekday: 'long' } : {}),
  })
}

export function fmtClock(instant) {
  if (!instant) return ''
  return new Date(instant).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo' })
}

export const money = (n) => fmtMoney(Number(n || 0))

/** A count in Arabic digits. */
/** The center's cut as it was in the period: one percent, or each one used when it changed midway. */
export const percentsText = (line) => (line.percents?.length ? line.percents : [line.centerPercent]).filter((p) => p != null).map((p) => `${num(p)}٪`).join(' ثم ')

export const num = (n) => Number(n || 0).toLocaleString('ar-EG')

/** A WhatsApp link that opens a chat with the number and the text filled in — nothing is sent until the user presses send. */
export function whatsappLink(phone, text) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return null
  const intl = digits.startsWith('20') ? digits : digits.startsWith('0') ? `2${digits}` : `20${digits}`
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`
}

/** A short, pleasant beep for the scanning desk — success high, problem low. Silent where audio is blocked. */
export function beep(ok = true) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    const ctx = beep.ctx || (beep.ctx = new Ctx())
    const osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = ok ? 1046 : 220
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (ok ? 0.18 : 0.4))
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + (ok ? 0.2 : 0.42))
  } catch { /* no sound is fine */ }
}

/** A stable ink per id, so each book cover keeps its colour. Flat brand inks, dark enough for white text. */
const COVERS = ['bg-brand-700', 'bg-mint-700', 'bg-grape-700', 'bg-ink-800', 'bg-brand-900', 'bg-mint-800', 'bg-grape-800', 'bg-sun-700']
export const coverOf = (id) => COVERS[Math.abs(Number(id) || 0) % COVERS.length]

/** The first letter of a teacher's own name, past the title ("مستر أحمد" gives "أ"). */
export const teacherInitial = (name) => String(name || '').replace(/^(مستر|مس|أ\.|ا\.)\s*/, '').trim().charAt(0)
