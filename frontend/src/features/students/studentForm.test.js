import test from 'node:test'
import assert from 'node:assert/strict'
import { BLANK_GUARDIAN, BLANK_STUDENT, gradeErrors, guardianErrors, levelOf, phoneError, studentBody, studentErrors } from './studentForm.js'

test('phones follow the server rule, Arabic digits included', () => {
  for (const ok of ['', '01012345678', '٠١٠١٢٣٤٥٦٧٨', '+20 (10) 1234-5678']) assert.equal(phoneError(ok), undefined, ok)
  for (const bad of ['123', 'abc1234567', '1234567890123456']) assert.ok(phoneError(bad), bad)
})

test('a student needs a name; the stage follows the year', () => {
  assert.deepEqual(Object.keys(studentErrors(BLANK_STUDENT)), ['fullName'])
  assert.deepEqual(studentErrors({ ...BLANK_STUDENT, fullName: 'سارة علي' }), {})
  assert.ok(studentErrors({ ...BLANK_STUDENT, fullName: 'س', nationalId: '123' }).nationalId)
  assert.equal(levelOf('الصف الثاني الإعدادي'), 'إعدادي')
  assert.equal(studentBody({ ...BLANK_STUDENT, fullName: ' سارة ' }).gradeLevel, 'ثانوي')
  assert.equal('birthDate' in studentBody({ ...BLANK_STUDENT, birthDate: '' }), false)
})

test('a guardian must be reachable', () => {
  assert.ok(guardianErrors({ ...BLANK_GUARDIAN, fullName: 'علي' }).phone)
  assert.deepEqual(guardianErrors({ ...BLANK_GUARDIAN, fullName: 'علي', email: 'a@b.co' }), {})
  assert.ok(guardianErrors({ ...BLANK_GUARDIAN, fullName: 'علي', email: 'nope' }).email)
})

test('a mark sits between zero and its maximum', () => {
  assert.deepEqual(gradeErrors({ title: 'شهر', score: '0', maxScore: '20' }), {})
  assert.ok(gradeErrors({ title: 'شهر', score: '21', maxScore: '20' }).score)
  assert.deepEqual(Object.keys(gradeErrors({ title: '', score: '', maxScore: '0' })).sort(), ['maxScore', 'score', 'title'])
})
