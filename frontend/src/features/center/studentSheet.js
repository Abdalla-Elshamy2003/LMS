import { readSheetFile, SheetFileError } from '../../lib/sheetFile'
import { toLatinDigits } from './studentLines'
import { num } from './centerUtils'

/** The server takes at most this many students in one request (CenterService.MAX_BULK). */
export const MAX_SHEET_ROWS = 200
const MAX_NAME = 120
const MAX_PHONE = 40
const HEADER_SEARCH_ROWS = 5

const normalize = (text) => String(text || '').toLowerCase()
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\s_\-.:]/g, '')
const PHONE_WORDS = ['موبايل', 'محمول', 'رقم', 'تليفون', 'تلفون', 'هاتف', 'phone', 'mobile', 'tel', 'whatsapp', 'واتس']
const PARENT_WORDS = ['ولي', 'والد', 'ابو', 'parent', 'guardian', 'father', 'mother']
const NAME_WORDS = ['اسم', 'الاسم', 'name']
const has = (text, words) => words.some((w) => text.includes(normalize(w)))

/** Which field a header cell names, or null. */
function fieldOf(header) {
  const h = normalize(header)
  if (!h) return null
  if (has(h, PHONE_WORDS)) return has(h, PARENT_WORDS) ? 'parentPhone' : 'phone'
  if (has(h, NAME_WORDS) && !has(h, PARENT_WORDS)) return 'name'
  return null
}

/** The header row (within the first few rows) and the column of each field; the first matching column wins. */
function findColumns(rows) {
  for (let r = 0; r < Math.min(rows.length, HEADER_SEARCH_ROWS); r++) {
    const columns = {}
    rows[r].forEach((cell, c) => {
      const field = fieldOf(cell)
      if (field && columns[field] === undefined) columns[field] = c
    })
    if (columns.name !== undefined) return { headerRow: r, columns }
  }
  return null
}

/** Arabic digits, spaces, dashes and brackets out; a leading zero Excel dropped (1012345678) put back. */
export function cleanPhone(value) {
  const phone = toLatinDigits(String(value || '')).replace(/[\s\-()./]/g, '')
  return /^1[0125]\d{8}$/.test(phone) ? `0${phone}` : phone
}
const EGYPT_MOBILE = /^(\+20|0020|0)1[0125]\d{8}$/

/**
 * Turns a student sheet into the rows POST /center/students takes ({ name, phone, parentPhone }),
 * with what is wrong on each line. `errors` stop the upload; `warnings` are worth a look but are accepted.
 */
export function studentsFromRows(sheetRows) {
  const found = findColumns(sheetRows)
  if (!found) throw new SheetFileError('مش لاقيين عمود "الاسم" في عناوين الملف. نزّل ملف النموذج واملاه بنفس العناوين.')
  const { headerRow, columns } = found
  const rows = []
  const errors = []
  const warnings = []
  const seen = new Map()
  let skipped = 0
  sheetRows.slice(headerRow + 1).forEach((cells, i) => {
    const line = headerRow + i + 2
    const name = (cells[columns.name] || '').replace(/\s+/g, ' ').trim()
    const phone = columns.phone === undefined ? '' : cleanPhone(cells[columns.phone])
    const parentPhone = columns.parentPhone === undefined ? '' : cleanPhone(cells[columns.parentPhone])
    if (!name) {
      if (phone || parentPhone) warnings.push(`صف ${num(line)}: فيه رقم من غير اسم، اتشال`)
      skipped += 1
      return
    }
    if (name.length > MAX_NAME) errors.push(`صف ${num(line)}: الاسم أطول من ${num(MAX_NAME)} حرف`)
    ;[[phone, 'موبايل الطالب'], [parentPhone, 'موبايل ولي الأمر']].forEach(([value, label]) => {
      if (!value) return
      if (value.length > MAX_PHONE) errors.push(`صف ${num(line)}: ${label} أطول من اللازم`)
      else if (!EGYPT_MOBILE.test(value)) warnings.push(`صف ${num(line)}: ${label} (${value}) مش شكل موبايل مصري`)
    })
    const key = `${normalize(name)}|${phone}`
    if (seen.has(key)) warnings.push(`صف ${num(line)}: نفس الطالب اللي في صف ${num(seen.get(key))}`)
    else seen.set(key, line)
    rows.push({ name, phone, parentPhone, line })
  })
  if (!rows.length) throw new SheetFileError('الملف مفيهوش أي اسم طالب تحت العناوين')
  if (rows.length > MAX_SHEET_ROWS) {
    errors.unshift(`الملف فيه ${num(rows.length)} طالب، والحد ${num(MAX_SHEET_ROWS)} في المرة الواحدة. قسّم الملف وارفعه على مرات.`)
  }
  return { rows, errors, warnings, skipped }
}

export async function parseStudentSheet(file) {
  return studentsFromRows(await readSheetFile(file))
}
