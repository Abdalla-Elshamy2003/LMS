import test from 'node:test'
import assert from 'node:assert/strict'
import { contentError, detailsError, examBody, examPatch, scheduleError } from './examDraft.js'

const form = { courseId: '7', title: ' وحدة 1 ', description: '', durationMinutes: '30', passPercent: 50, shuffleQuestions: true, shuffleOptions: true,
  fullscreen: false, disableCopy: true, detectTabSwitch: true, startAt: '2027-02-01T10:00', endAt: '', showResults: 'NEVER', showCorrectAnswers: false, easy: 0, medium: 0, hard: 0 }

test('emptying one date clears that date only', () => {
  const patch = examPatch(form)
  assert.equal(patch.clearEnd, true)
  assert.equal(patch.clearStart, false)
  assert.equal(patch.startAt, examBody(form).startAt)
})

test('a new paper is sent, the same paper is not, and leaving the paper removes it', () => {
  assert.equal(examPatch(form, { pdfKey: 'new', savedPdfKey: 'old' }).pdfKey, 'new')
  assert.equal(examPatch(form, { pdfKey: 'old', savedPdfKey: 'old' }).pdfKey, null)
  assert.equal(examPatch(form, { pdfKey: 'old', savedPdfKey: 'old' }).clearPdf, false)
  assert.equal(examPatch(form, { savedPdfKey: 'old' }).clearPdf, true)
})

test('after the first attempt only the settings the server still takes are sent', () => {
  assert.deepEqual(Object.keys(examPatch(form, { frozen: true })).sort(),
    ['clearEnd', 'description', 'endAt', 'passPercent', 'showCorrectAnswers', 'showResults', 'title'])
})

test('each step says what is missing', () => {
  assert.equal(detailsError(form), '')
  assert.match(detailsError({ ...form, durationMinutes: '' }), /المدة/)
  assert.match(contentError('auto', form, {}), /للتوليد/)
  assert.match(contentError('manual', form, { selected: [{ points: 1, pointsOverride: 0 }] }), /أكبر من صفر/)
  assert.match(contentError('pdf', form, { hasPdf: false }), /ملف/)
  assert.match(scheduleError({ ...form, endAt: '2027-01-01T10:00' }), /بعد الفتح/)
  assert.match(scheduleError({ startAt: '', endAt: '2026-01-01T10:00' }, { isNew: true }), /عدّى/)
})
