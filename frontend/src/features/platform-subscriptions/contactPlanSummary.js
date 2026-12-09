// Extension kept so Node's test runner can load this file as well as Vite.
import { planPriceLabel } from './plans.js'

/**
 * The visible, editable summary the Contact page places in its message field when a plan is chosen. It is contact
 * information for the team, never billing data: the person can edit or delete it like any other text.
 */
export const SUMMARY_HEADER = '— ملخص الاشتراك (للتواصل فقط) —'

/** The summary text for a plan and an optional expected-teachers count; '' when no plan is chosen. */
export function buildPlanSummary(plan, expectedTeachers) {
  if (!plan) return ''
  const lines = [SUMMARY_HEADER, `الخطة المطلوبة: ${plan.name} — ${planPriceLabel(plan)}`]
  const n = Number(expectedTeachers)
  if (String(expectedTeachers ?? '').trim() !== '' && Number.isFinite(n) && n > 0) lines.push(`عدد المدرسين المتوقع: ${n}`)
  return lines.join('\n')
}

const SEPARATOR = '\n\n'

/**
 * Places `next` in the message, replacing `previous` where it still appears verbatim.
 *
 * Returns { message, applied }. `applied` is false when `previous` was edited or removed by the person: their text is
 * then returned untouched and nothing is inserted, so the message never carries two summaries. The person's own
 * text is never altered; the summary is appended after it, separated by a blank line we also remove on deselect.
 */
export function applyPlanSummary(message, previous, next) {
  const text = message || ''
  if (previous) {
    const at = text.indexOf(previous)
    if (at === -1) return { message: text, applied: false }
    if (!next) {
      const before = text.slice(0, at)
      const lead = before.endsWith(SEPARATOR) ? before.slice(0, -SEPARATOR.length) : before
      return { message: lead + text.slice(at + previous.length), applied: true }
    }
    return { message: text.slice(0, at) + next + text.slice(at + previous.length), applied: true }
  }
  if (!next || text.includes(next)) return { message: text, applied: true }
  return { message: text ? text + SEPARATOR + next : next, applied: true }
}

/** True once a plan's summary was placed in the message and the person has since changed or removed it. */
export const summaryEdited = (message, previous) => Boolean(previous) && !(message || '').includes(previous)
