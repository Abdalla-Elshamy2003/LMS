import assert from 'node:assert/strict'
import test from 'node:test'
import { SUMMARY_HEADER, applyPlanSummary, buildPlanSummary, summaryEdited } from './contactPlanSummary.js'
import { planByKey } from './plans.fixtures.js'

const growth = buildPlanSummary(planByKey('growth'), '')
const growthWithTeachers = buildPlanSummary(planByKey('growth'), '2')
const academy = buildPlanSummary(planByKey('academy'), '2')

test('the summary names the plan, its price and the teacher count when given', () => {
  assert.equal(growth, `${SUMMARY_HEADER}\nالخطة المطلوبة: Growth — 999 ج.م / شهرياً`)
  assert.equal(growthWithTeachers, `${growth}\nعدد المدرسين المتوقع: 2`)
  assert.equal(buildPlanSummary(planByKey('enterprise'), '0'), `${SUMMARY_HEADER}\nالخطة المطلوبة: Enterprise — سعر مخصّص`)
  assert.equal(buildPlanSummary(null, '3'), '')
})

test('a summary is appended after the person\'s own text, which is left exactly as typed', () => {
  assert.deepEqual(applyPlanSummary('', '', growth), { message: growth, applied: true })
  const typed = 'عندنا أكاديمية أونلاين.  \n'
  assert.deepEqual(applyPlanSummary(typed, '', growth), { message: `${typed}\n\n${growth}`, applied: true })
})

test('changing the plan or the teacher count replaces the earlier summary in place, never adding a second one', () => {
  const start = applyPlanSummary('سلام،', '', growth).message
  const changed = applyPlanSummary(start, growth, academy)
  assert.deepEqual(changed, { message: `سلام،\n\n${academy}`, applied: true })
  assert.equal(changed.message.split(SUMMARY_HEADER).length - 1, 1)
  const withTeachers = applyPlanSummary(start, growth, growthWithTeachers)
  assert.equal(withTeachers.message.split(SUMMARY_HEADER).length - 1, 1)
})

test('once the person has edited the summary nothing is inserted and their text is returned untouched', () => {
  const edited = `سلام،\n\n${growth.replace('Growth', 'Growth أو Academy')}`
  assert.deepEqual(applyPlanSummary(edited, growth, academy), { message: edited, applied: false })
  assert.equal(summaryEdited(edited, growth), true)
  assert.equal(summaryEdited(`سلام،\n\n${growth}`, growth), false)
  assert.equal(summaryEdited('anything', ''), false)
})

test('deselecting the plan removes an intact summary together with the blank line that was added for it', () => {
  const withSummary = applyPlanSummary('سلام،', '', growth).message
  assert.deepEqual(applyPlanSummary(withSummary, growth, ''), { message: 'سلام،', applied: true })
  assert.deepEqual(applyPlanSummary(growth, growth, ''), { message: '', applied: true })
})

test('a summary already present verbatim is not duplicated', () => {
  assert.deepEqual(applyPlanSummary(growth, '', growth), { message: growth, applied: true })
})
