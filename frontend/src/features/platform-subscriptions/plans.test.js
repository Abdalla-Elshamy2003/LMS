import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BONUS_DAYS, PLANS, REVENUE_SHARE, fmtPlanMoney, planByKey, planPriceLabel, rangeLowerBound, storageLabel, storageShort,
  studentRangeHint, teachersLabel, teachersOverLimit,
} from './plans.js'

test('the catalogue is the approved one: four plans, prices, limits and extra-student prices', () => {
  assert.deepEqual(PLANS.map((p) => p.key), ['starter', 'growth', 'academy', 'enterprise'])
  const [starter, growth, academy, enterprise] = PLANS
  assert.deepEqual([starter.monthlyPrice, starter.teacherLimit, starter.studentLimit, starter.storage, starter.extraStudentPrice], [499, 1, 100, { value: 100, unit: 'GB' }, 10])
  assert.deepEqual([growth.monthlyPrice, growth.teacherLimit, growth.studentLimit, growth.storage, growth.extraStudentPrice], [999, 3, 300, { value: 300, unit: 'GB' }, 7])
  assert.deepEqual([academy.monthlyPrice, academy.teacherLimit, academy.studentLimit, academy.storage, academy.extraStudentPrice], [1999, 5, 600, { value: 1, unit: 'TB' }, 5])
  assert.equal(enterprise.custom, true)
  assert.equal(BONUS_DAYS, 14)
  assert.deepEqual(REVENUE_SHARE, { platformPercent: 30, ownerPercent: 70 })
})

test('plan lookup accepts link values loosely and rejects unknown ones', () => {
  assert.equal(planByKey('growth').name, 'Growth')
  assert.equal(planByKey(' Academy ').key, 'academy')
  assert.equal(planByKey('premium'), null)
  assert.equal(planByKey(undefined), null)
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
  assert.equal(studentRangeHint(planByKey('enterprise'), '1 - 50'), null)
  assert.equal(studentRangeHint(null, '1 - 50'), null)
})

test('expected teachers above the plan seats is flagged, except for Enterprise and blanks', () => {
  assert.equal(teachersOverLimit(planByKey('starter'), '2'), true)
  assert.equal(teachersOverLimit(planByKey('growth'), '3'), false)
  assert.equal(teachersOverLimit(planByKey('growth'), ''), false)
  assert.equal(teachersOverLimit(planByKey('enterprise'), '40'), false)
})
