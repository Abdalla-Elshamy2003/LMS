/** Days and hours as the academy lives them: always Cairo, whatever the device's own timezone is. */
const ZONE = 'Africa/Cairo'
const day = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** yyyy-MM-dd of a moment in Cairo. */
export const cairoDate = (at = new Date()) => day.format(new Date(at))

/** HH:mm of a moment in Cairo. */
export const cairoTime = (at = new Date()) => clock.format(new Date(at))

/** yyyy-MM of a moment in Cairo. */
export const cairoMonth = (at = new Date()) => cairoDate(at).slice(0, 7)

/** A yyyy-MM-dd date moved by whole days. */
export function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** 0 = Sunday … 6 = Saturday, for a yyyy-MM-dd date. */
export const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay()

/** The moment a Cairo date and HH:mm stand for, as an ISO string. Cairo moves its clocks, so the offset is looked up. */
export function cairoInstant(date, time) {
  const asUtc = new Date(`${date}T${time}:00Z`)
  const offset = (at) => new Date(`${cairoDate(at)}T${cairoTime(at)}:00Z`) - at
  return new Date(asUtc - offset(new Date(asUtc - offset(asUtc)))).toISOString()
}
