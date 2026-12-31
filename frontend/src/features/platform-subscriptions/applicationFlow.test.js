import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applicantTypesFor, applicationRequest, catalogueChanged, newRequestKey, readApplication, requestKeeper, resolveApplicantType,
  saveApplication, submitErrorMessage, trackingProblem,
} from './applicationFlow.js'
import { planByKey } from './plans.fixtures.js'

const form = { accountType: 'TEACHER', fullName: ' سارة أحمد ', email: 'sara@example.com', phone: '01000000000', institutionName: 'أكاديمية سارة', institutionType: 'مدرسة', expectedStudents: '200 - 500', expectedTeachers: '3', message: ' ' }

test('the request carries the numeric plan id and keeps the expected ranges as text', () => {
  const body = applicationRequest(form, planByKey('growth'))
  assert.deepEqual([body.planId, body.accountType, body.fullName], [2, 'TEACHER', 'سارة أحمد'])
  assert.deepEqual([body.expectedStudents, body.expectedTeachers, body.message], ['200 - 500', '3', null])
  assert.equal(body.institutionType, null, 'only a center has an institution type')
  assert.equal(applicationRequest({ ...form, accountType: 'CENTER' }, planByKey('growth')).institutionType, 'مدرسة')
})

test('the applicant kind follows what the plan accepts', () => {
  assert.deepEqual(applicantTypesFor(planByKey('starter')).map((t) => t.key), ['TEACHER'])
  assert.equal(resolveApplicantType(planByKey('starter'), 'CENTER'), 'TEACHER')
  assert.equal(resolveApplicantType(planByKey('growth'), 'CENTER'), 'CENTER')
  assert.equal(resolveApplicantType(planByKey('growth'), ''), '')
})

test('the same details reuse their key after a lost reply; changed details get a new one', () => {
  const keyFor = requestKeeper()
  const first = keyFor(applicationRequest(form, planByKey('growth')))
  assert.equal(keyFor(applicationRequest(form, planByKey('growth'))), first)
  assert.notEqual(keyFor(applicationRequest({ ...form, phone: '01111111111' }, planByKey('growth'))), first)
  assert.match(newRequestKey(), /^[0-9a-f]{32}$/)
})

test('a changed catalogue is told apart from bad details, and every refusal has wording', () => {
  assert.equal(catalogueChanged(409, 'PLAN_NOT_EFFECTIVE'), true)
  assert.equal(catalogueChanged(404), true)
  assert.equal(catalogueChanged(409, 'Idempotency conflict'), false)
  assert.equal(new Set([400, 404, 429, 500, 503, undefined].map((s) => submitErrorMessage(s))).size, 6)
})

test('expired access, too many tries and an outage are different tracking problems', () => {
  assert.deepEqual([401, 429, 500, undefined].map((s) => trackingProblem(s).kind), ['access', 'busy', 'outage', 'outage'])
})

test('tracking keeps only the reference and token, and survives broken or blocked storage', () => {
  const map = new Map()
  const storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) }
  assert.equal(saveApplication({ publicRef: 'R1', accessToken: 't', invoiceAmount: 999 }, storage), true)
  assert.deepEqual(readApplication(storage), { publicRef: 'R1', accessToken: 't' })
  assert.equal(readApplication({ getItem: () => '{broken' }), null)
  assert.equal(saveApplication({}, { setItem() { throw new Error('blocked') } }), false)
})
