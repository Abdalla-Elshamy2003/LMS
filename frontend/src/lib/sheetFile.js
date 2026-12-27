/**
 * Reads the first sheet of an .xlsx or .csv file into rows of trimmed strings, in the browser and with no library:
 * an .xlsx is a zip of XML parts, read here with DecompressionStream and DOMParser.
 */

export class SheetFileError extends Error {}

const EOCD = 0x06054b50
const CENTRAL = 0x02014b50

/** The zip's entries by name, each read on demand. */
function zipEntries(buffer) {
  const view = new DataView(buffer)
  let end = -1
  for (let i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 65557); i--) {
    if (view.getUint32(i, true) === EOCD) { end = i; break }
  }
  if (end < 0) throw new SheetFileError('الملف ده مش ملف إكسيل xlsx سليم')
  const count = view.getUint16(end + 10, true)
  let at = view.getUint32(end + 16, true)
  const decoder = new TextDecoder()
  const entries = new Map()
  for (let n = 0; n < count; n++) {
    if (view.getUint32(at, true) !== CENTRAL) throw new SheetFileError('الملف ده مش ملف إكسيل xlsx سليم')
    const method = view.getUint16(at + 10, true)
    const size = view.getUint32(at + 20, true)
    const nameLength = view.getUint16(at + 28, true)
    const skip = nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
    const local = view.getUint32(at + 42, true)
    const name = decoder.decode(new Uint8Array(buffer, at + 46, nameLength))
    entries.set(name, { method, size, local })
    at += 46 + skip
  }
  return { view, entries }
}

async function readEntry({ view, entries }, name) {
  const entry = entries.get(name)
  if (!entry) return null
  const start = entry.local + 30 + view.getUint16(entry.local + 26, true) + view.getUint16(entry.local + 28, true)
  const bytes = new Uint8Array(view.buffer, start, entry.size)
  if (entry.method === 0) return new TextDecoder().decode(bytes)
  if (entry.method !== 8) throw new SheetFileError('الملف مضغوط بطريقة مش مدعومة، احفظه تاني من إكسيل')
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Response(stream).text()
}

const xml = (text) => new DOMParser().parseFromString(text, 'application/xml')
const all = (node, tag) => Array.from(node.getElementsByTagNameNS('*', tag))
/** The text of a string item: its <t> runs, without phonetic hints (<rPh>). */
const runsText = (node) => all(node, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('')

/** "C12" → 2 (zero-based column). */
function columnIndex(ref) {
  const letters = /^[A-Z]+/i.exec(ref || '')?.[0].toUpperCase() || ''
  return [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1
}

/** Excel stores a phone typed as a number as "1012345678" or "1.012345678E9"; both come back as plain digits. */
function numberText(raw) {
  const n = Number(raw)
  return Number.isFinite(n) && Number.isInteger(n) && Math.abs(n) < 1e17 ? String(n) : raw
}

async function firstSheetPath(zip) {
  const workbook = await readEntry(zip, 'xl/workbook.xml')
  const rels = await readEntry(zip, 'xl/_rels/workbook.xml.rels')
  if (workbook && rels) {
    const sheet = all(xml(workbook), 'sheet')[0]
    const id = sheet && Array.from(sheet.attributes).find((a) => a.localName === 'id')?.value
    const target = id && all(xml(rels), 'Relationship').find((r) => r.getAttribute('Id') === id)?.getAttribute('Target')
    if (target) return target.startsWith('/') ? target.slice(1) : `xl/${target}`
  }
  return 'xl/worksheets/sheet1.xml'
}

export async function readXlsxRows(buffer) {
  const zip = zipEntries(buffer)
  const sharedXml = await readEntry(zip, 'xl/sharedStrings.xml')
  const shared = sharedXml ? all(xml(sharedXml), 'si').map(runsText) : []
  const sheetXml = await readEntry(zip, await firstSheetPath(zip))
  if (!sheetXml) throw new SheetFileError('مش لاقيين أي شيت جوه الملف')
  // Excel skips empty rows, so each row goes back to its own number (r="5") and the gaps stay as empty rows.
  const rows = []
  all(xml(sheetXml), 'row').forEach((row, i) => {
    const number = Number(row.getAttribute('r')) || i + 1
    const cells = []
    all(row, 'c').forEach((c, i) => {
      const ref = c.getAttribute('r')
      const col = ref ? columnIndex(ref) : i
      const type = c.getAttribute('t')
      const v = all(c, 'v')[0]?.textContent ?? ''
      cells[col] = type === 's' ? shared[Number(v)] ?? ''
        : type === 'inlineStr' ? runsText(c)
        : type === 'str' || type === 'b' || type === 'e' ? v
        : numberText(v)
    })
    rows[number - 1] = Array.from(cells, (cell) => (cell ?? '').trim())
  })
  return Array.from(rows, (row) => row || [])
}

/** CSV as Excel saves it: comma, semicolon or tab, with quoted cells. */
export function readCsvRows(text) {
  const body = text.replace(/^\uFEFF/, '')
  const firstLine = body.split(/\r?\n/, 1)[0]
  const delimiter = [',', ';', '\t'].reduce((best, d) => (firstLine.split(d).length > firstLine.split(best).length ? d : best), ',')
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]
    if (quoted) {
      if (ch === '"' && body[i + 1] === '"') { cell += '"'; i++ } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === delimiter) { row.push(cell.trim()); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && body[i + 1] === '\n') i++
      row.push(cell.trim()); rows.push(row); row = []; cell = ''
    } else cell += ch
  }
  if (cell || row.length) { row.push(cell.trim()); rows.push(row) }
  return rows
}

export async function readSheetFile(file) {
  const name = file.name.toLowerCase()
  if (name.endsWith('.csv')) return readCsvRows(await file.text())
  if (name.endsWith('.xlsx')) return readXlsxRows(await file.arrayBuffer())
  if (name.endsWith('.xls')) throw new SheetFileError('صيغة xls القديمة مش مدعومة: افتح الملف في إكسيل واحفظه بصيغة xlsx')
  throw new SheetFileError('ارفع ملف إكسيل xlsx أو csv')
}
