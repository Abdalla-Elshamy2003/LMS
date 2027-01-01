import test from 'node:test'
import assert from 'node:assert/strict'
import { BLANK, formOf, teacherProblems } from './teacherRules.js'

const GOOD = { ...BLANK, fullName: 'أ. محمد', email: 'teacher@example.com' }

test('name and a real email are all an edit needs', () => {
  assert.deepEqual(teacherProblems(GOOD), {})
  assert.deepEqual(Object.keys(teacherProblems({ ...BLANK, email: 'nope' })), ['fullName', 'email'])
})

test('optional fields are checked only when filled, the password only when asked for', () => {
  assert.deepEqual(Object.keys(teacherProblems({ ...GOOD, phone: 'abc', photoUrl: 'javascript:1' })), ['phone', 'photoUrl'])
  assert.deepEqual(Object.keys(teacherProblems(GOOD, { needPassword: true })), ['password'])
})

test('a saved teacher opens with blanks for what is missing and never a password', () => {
  assert.deepEqual(formOf({ id: 4, fullName: 'سارة', email: 'a@b.co', phone: null }), { fullName: 'سارة', email: 'a@b.co', phone: '', title: '', subjects: '', bio: '', photoUrl: '' })
})

test('a made-up address is not shown, and a username teacher may leave the email blank', () => {
  const form = formOf({ fullName: 'سارة', email: '1b2c@accounts.local' })
  assert.equal(form.email, '')
  assert.deepEqual(teacherProblems(form, { needEmail: false }), {})
  assert.deepEqual(Object.keys(teacherProblems({ ...form, email: 'x' }, { needEmail: false })), ['email'])
})
