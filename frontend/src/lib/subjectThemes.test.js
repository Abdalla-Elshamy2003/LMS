import test from 'node:test'
import assert from 'node:assert/strict'
import { pageTheme, themeFor } from './subjectThemes.js'

test('a page that never chose a theme only looks like maths when its subject is maths', () => {
  assert.equal(pageTheme({ subjectTheme: 'math', subject: 'الرياضيات' }), 'math')
  assert.equal(pageTheme({ subjectTheme: 'math', subject: '' }), 'math')
  assert.equal(pageTheme({ subjectTheme: 'math', subject: 'لغة إنجليزية' }), 'general')
  assert.equal(pageTheme({ subjectTheme: 'history', subject: 'دراسات' }), 'history')
  assert.equal(pageTheme({ subjectTheme: 'unknown' }), 'general')
})

test('an unknown theme falls back to the neutral one', () => {
  assert.equal(themeFor('unknown').label, 'مادة تانية')
})
