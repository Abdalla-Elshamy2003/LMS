import { fmtNum } from '../../lib/format.js'

/** What a press on «إرسال تذكيرات» did, in words: { tone, text }. */
export function reminderResult({ sent, skipped, ruleActive }) {
  if (!ruleActive) return { tone: 'warning', text: 'مفيش قاعدة تذكير بالأقساط شغالة، فمفيش حاجة اتبعتت. شغّلها من إعدادات الإشعارات وجرّب تاني.' }
  const again = skipped > 0 ? ` ${fmtNum(skipped)} قسط اتبعتله تذكير من أقل من ٣ أيام فاتسابوا.` : ''
  if (sent === 0) return { tone: 'info', text: `مفيش أقساط محتاجة تذكير دلوقتي.${again}` }
  return { tone: 'success', text: `اتبعت ${fmtNum(sent)} تذكير.${again}` }
}
