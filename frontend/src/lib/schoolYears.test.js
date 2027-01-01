import test from 'node:test'
import assert from 'node:assert/strict'
import { academicYear } from './schoolYears.js'

test('the school year turns over in August', () => {
  assert.equal(academicYear(new Date(2027, 0, 1)), '٢٠٢٦ / ٢٠٢٧')
  assert.equal(academicYear(new Date(2027, 6, 31)), '٢٠٢٦ / ٢٠٢٧')
  assert.equal(academicYear(new Date(2027, 7, 1)), '٢٠٢٧ / ٢٠٢٨')
})
