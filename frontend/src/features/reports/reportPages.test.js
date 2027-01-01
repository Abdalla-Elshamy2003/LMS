import test from 'node:test'
import assert from 'node:assert/strict'
import { reportPages } from './reportPages.js'

test('every student is printed once, in order', () => {
  const rows = Array.from({ length: 1809 }, (_, i) => i)
  const pages = reportPages(rows)
  assert.deepEqual(pages.flat(), rows)
  assert.ok(pages.every((p) => p.length > 0 && p.length <= 26))
  assert.deepEqual(reportPages([]), [[]])
})
