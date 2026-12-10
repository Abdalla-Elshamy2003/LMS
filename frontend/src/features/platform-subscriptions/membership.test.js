import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CENTER_MEMBERSHIP_CAPABILITIES, MEMBERSHIP_REQUEST_STATES, isEgyptianMobile, membershipRequestState, normalizeMobile,
  pendingInvitations, seatState, teacherLookupState,
} from './membership.js'

test('search, request and response stay disabled until the backend contract exists', () => {
  assert.equal(CENTER_MEMBERSHIP_CAPABILITIES.canSearchTeachers, false)
  assert.equal(CENTER_MEMBERSHIP_CAPABILITIES.canRequestMembership, false)
  assert.equal(CENTER_MEMBERSHIP_CAPABILITIES.canRespond, false)
})

test('request states resolve known keys only', () => {
  assert.deepEqual(Object.keys(MEMBERSHIP_REQUEST_STATES), ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'])
  assert.equal(membershipRequestState('PENDING').tone, 'amber')
  assert.equal(membershipRequestState('ACTIVE'), null)
})

test('mobile normalisation handles Arabic digits, separators and country prefixes', () => {
  assert.equal(normalizeMobile('٠١٠١٢٣٤٥٦٧٨'), '01012345678')
  assert.equal(normalizeMobile(' 010 1234-5678 '), '01012345678')
  assert.equal(normalizeMobile('+20 10 1234 5678'), '01012345678')
  assert.equal(normalizeMobile('0020101234567 8'), '01012345678')
  assert.equal(normalizeMobile('201012345678'), '01012345678')
  assert.equal(normalizeMobile(null), '')
})

test('only local Egyptian mobiles validate', () => {
  for (const ok of ['01012345678', '01112345678', '01212345678', '01512345678']) assert.equal(isEgyptianMobile(ok), true, ok)
  for (const bad of ['01312345678', '0101234567', '010123456789', '1012345678', '', undefined]) assert.equal(isEgyptianMobile(bad), false, String(bad))
})

test('lookup state comes only from a server answer', () => {
  assert.equal(teacherLookupState(undefined), null)
  assert.equal(teacherLookupState(null), null)
  assert.deepEqual(teacherLookupState({}), { found: false })
  const teacher = { name: 'أ. مثال', subject: 'فيزياء' }
  assert.deepEqual(teacherLookupState({ teacher }), { found: true, teacher })
})

test('seat state is null without the server limits', () => {
  assert.equal(seatState(null), null)
  assert.equal(seatState({ used: 4, limit: 5 }).remaining, 1)
})

test('pending invitations: null when unavailable, otherwise PENDING only', () => {
  assert.equal(pendingInvitations(null), null)
  assert.equal(pendingInvitations(undefined), null)
  assert.deepEqual(pendingInvitations([]), [])
  const rows = [{ id: 1, state: 'PENDING' }, { id: 2, state: 'ACCEPTED' }, null]
  assert.deepEqual(pendingInvitations(rows), [{ id: 1, state: 'PENDING' }])
})
