import assert from 'node:assert/strict'
import test from 'node:test'
import { RECEIPT_ERRORS, RECEIPT_MAX_BYTES, RECEIPT_UPLOAD, validateReceipt } from './receipt.js'

const file = (name, type, size = 1024) => ({ name, type, size })

test('receipt upload stays disabled until the secured endpoint exists', () => {
  assert.equal(RECEIPT_UPLOAD.enabled, false)
  assert.match(RECEIPT_UPLOAD.unavailableNote, /غير متاح حاليًا/)
})

test('PNG, JPG, JPEG and PDF with their MIME types are accepted, extension case ignored', () => {
  for (const f of [file('r.png', 'image/png'), file('r.jpg', 'image/jpeg'), file('r.JPEG', 'image/jpeg'), file('r.Pdf', 'application/pdf')]) {
    assert.deepEqual(validateReceipt(f), { ok: true }, f.name)
  }
})

test('other types, mismatched MIME types and missing extensions are rejected', () => {
  for (const f of [
    file('r.gif', 'image/gif'), file('r.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
    file('r.exe', 'image/png'), file('r.png', 'application/pdf'), file('r.pdf', ''), file('receipt', 'image/png'),
  ]) {
    assert.deepEqual(validateReceipt(f), { ok: false, error: RECEIPT_ERRORS.TYPE }, f.name)
  }
})

test('size: empty rejected, exactly 5 MB accepted, one byte over rejected', () => {
  assert.equal(validateReceipt(file('r.png', 'image/png', 0)).error, RECEIPT_ERRORS.EMPTY)
  assert.equal(validateReceipt(file('r.png', 'image/png', Number.NaN)).error, RECEIPT_ERRORS.EMPTY)
  assert.deepEqual(validateReceipt(file('r.png', 'image/png', RECEIPT_MAX_BYTES)), { ok: true })
  assert.equal(validateReceipt(file('r.png', 'image/png', RECEIPT_MAX_BYTES + 1)).error, RECEIPT_ERRORS.SIZE)
})

test('no file is reported as missing', () => {
  assert.equal(validateReceipt(null).error, RECEIPT_ERRORS.MISSING)
  assert.equal(validateReceipt(undefined).error, RECEIPT_ERRORS.MISSING)
})
