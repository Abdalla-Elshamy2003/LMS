import test from 'node:test'
import assert from 'node:assert/strict'
import { csvCell } from './csv.js'

test('text a spreadsheet would run as a formula is kept as text', () => {
  for (const text of ['=1+1', '+SUM(A1)', '-2+cmd', '@x', '\t=1', ' =1']) assert.ok(csvCell(text).replace(/^"/, '').startsWith("'"), text)
})

test('numbers, phones and ordinary text are untouched', () => {
  assert.equal(csvCell(-5), '-5')
  assert.equal(csvCell('-12.5'), '-12.5')
  assert.equal(csvCell('+201012345678'), '+201012345678')
  assert.equal(csvCell('أحمد'), 'أحمد')
  assert.equal(csvCell(null), '')
  assert.equal(csvCell('a,"b"'), '"a,""b"""')
})
