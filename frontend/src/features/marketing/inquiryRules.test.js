import test from 'node:test'
import assert from 'node:assert/strict'
import { inquiryProblems } from './inquiryRules.js'

const form = { fullName: 'منى', email: 'mona@example.com', phone: '', message: '' }

test('an inquiry needs a name and a real email; the phone is optional but must look like one', () => {
  assert.deepEqual(inquiryProblems(form), {})
  assert.deepEqual(inquiryProblems({ ...form, phone: '٠١٠٠ ١٢٣ ٤٥٦٧' }), {})
  assert.deepEqual(Object.keys(inquiryProblems({ fullName: ' ', email: 'mona@', phone: '123' })), ['fullName', 'email', 'phone'])
})
