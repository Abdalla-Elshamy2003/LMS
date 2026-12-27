const PHONE = /^\+?[\d\s٠-٩]{7,}$/
export const toLatinDigits = (text) => text.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\s/g, '')

/** "علي محمود - 01012345678 - 01098765432": a name, then the student's phone and the parent's, if given. */
export function parseStudentLines(text) {
  return text.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const parts = line.split(/\s*[-–,،|\t]\s*/).map((p) => p.trim()).filter(Boolean)
    const phones = parts.filter((p) => PHONE.test(p)).map(toLatinDigits)
    const name = parts.filter((p) => !PHONE.test(p)).join(' ')
    return { name, phone: phones[0] || '', parentPhone: phones[1] || '' }
  }).filter((r) => r.name)
}
