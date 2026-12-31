import assert from 'node:assert/strict'
import test from 'node:test'
import {
  STORAGE_UNITS, UNSTATED, extraStudentLabel, findPlan, fmtPlanMoney, limitLabel, planPriceLabel, rangeLowerBound,
  storageLabel, storageShort, studentRangeHint, studentsLabel, teachersLabel, teachersOverLimit, toPlan, toPlans,
} from './plans.js'
import { LEGACY_ROW, PLANS, ROWS, planByKey } from './plans.fixtures.js'

test('a catalogue row is read as the server states it', () => {
  const growth = toPlan(ROWS[1])
  assert.deepEqual([growth.id, growth.key, growth.monthlyPrice, growth.teacherLimit, growth.studentLimit, growth.storageBytes, growth.extraStudentPrice], [2, 'growth', 999, 3, 300, 3e11, 7])
  assert.deepEqual([growth.custom, growth.purchasable, growth.accountTypes], [false, true, ['TEACHER', 'CENTER']])
  assert.deepEqual([planByKey('enterprise').custom, planByKey('enterprise').monthlyPrice, planByKey('enterprise').purchasable], [true, null, false])
  assert.deepEqual(toPlans(null), [])
})

test('a term the server does not state is unknown, never unlimited or zero', () => {
  const old = toPlan(LEGACY_ROW)
  assert.equal(old.key, 'old_plan')
  assert.deepEqual([old.teacherLimit, old.studentLimit, old.storageBytes, old.extraStudentPrice, old.accountTypes, old.purchasable], [null, null, null, null, null, false])
  for (const label of [teachersLabel(old.teacherLimit), studentsLabel(old.studentLimit), storageLabel(old), storageShort(old), extraStudentLabel(old), limitLabel(null)]) assert.equal(label, UNSTATED)
  assert.equal(planPriceLabel(null), 'السعر غير متاح')
})

test('an unlimited term is worded as such', () => {
  const plan = toPlan({ ...ROWS[0], catalogue: { ...ROWS[0].catalogue, terms: { ...ROWS[0].catalogue.terms, teacherSeats: { mode: 'UNLIMITED', value: null } } } })
  assert.equal(teachersLabel(plan.teacherLimit), 'مدرسين بدون حد')
  assert.equal(teachersOverLimit(plan, '4000'), false)
})

test('plan lookup accepts link values loosely and rejects unknown ones', () => {
  assert.equal(findPlan(PLANS, 'growth').name, 'Growth')
  assert.equal(findPlan(PLANS, ' Academy ').key, 'academy')
  for (const key of ['premium', undefined]) assert.equal(findPlan(PLANS, key), null)
  assert.equal(findPlan(null, 'growth'), null)
})

test('labels follow the approved references: Western digits, grouped thousands, Arabic units', () => {
  assert.equal(fmtPlanMoney(1999), '1,999 ج.م')
  assert.equal(planPriceLabel(planByKey('growth')), '999 ج.م / شهرياً')
  assert.equal(planPriceLabel(planByKey('enterprise')), 'سعر مخصّص')
  assert.equal(teachersLabel(1), 'مدرس واحد')
  assert.equal(teachersLabel(5), '5 مدرسين')
  assert.equal(storageLabel(planByKey('starter')), '100 جيجابايت')
  assert.equal(storageLabel(planByKey('academy')), '1 تيرابايت')
  assert.equal(storageShort(planByKey('academy')), '1 TB')
  assert.equal(STORAGE_UNITS.TB, 1e12)
})

test('the student hint reads the existing Contact ranges and flags a range that starts above the limit', () => {
  assert.equal(rangeLowerBound('200 - 500'), 200)
  assert.equal(rangeLowerBound('أكثر من 1,000'), 1000)
  assert.equal(rangeLowerBound(''), null)
  const growth = planByKey('growth')
  assert.equal(studentRangeHint(growth, '200 - 500').overLimit, false)
  assert.equal(studentRangeHint(growth, '500 - 1,000').overLimit, true)
  assert.match(studentRangeHint(growth, '').text, /300 طالب نشط/)
  assert.match(studentRangeHint(growth, '').text, /7 ج\.م/)
  for (const plan of [planByKey('enterprise'), toPlan(LEGACY_ROW), null]) assert.equal(studentRangeHint(plan, '1 - 50'), null)
})

test('expected teachers above the plan seats is flagged, except for quote plans, unknown seats and blanks', () => {
  assert.equal(teachersOverLimit(planByKey('starter'), '2'), true)
  assert.equal(teachersOverLimit(planByKey('growth'), '3'), false)
  assert.equal(teachersOverLimit(planByKey('growth'), ''), false)
  assert.equal(teachersOverLimit(planByKey('enterprise'), '40'), false)
  assert.equal(teachersOverLimit(toPlan(LEGACY_ROW), '40'), false)
})
