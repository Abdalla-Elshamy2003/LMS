import test from 'node:test'
import assert from 'node:assert/strict'
import { canOpen } from './access.js'

const PAGES = [
  { to: '/app', roles: 'ALL' },
  { to: '/app/courses', roles: 'ALL' },
  { to: '/app/family', roles: ['PARENT'] },
  { to: '/app/family/finance', roles: ['PARENT'] },
  { to: '/app/students', roles: ['TEACHER'] },
  { to: '/app/control', roles: ['SUPER_ADMIN'] },
  { to: '/app/profile', roles: 'ALL' },
]

test('a page opens for its roles and everything under it follows', () => {
  assert.equal(canOpen(PAGES, '/app/control/teachers/3', 'SUPER_ADMIN'), true)
  assert.equal(canOpen(PAGES, '/app/control/teachers/3', 'STUDENT'), false)
  assert.equal(canOpen(PAGES, '/app/family/finance', 'TEACHER'), false)
})

test('a parent opens their child but not the list of students', () => {
  assert.equal(canOpen(PAGES, '/app/students/7', 'PARENT'), true)
  assert.equal(canOpen(PAGES, '/app/students', 'PARENT'), false)
})

test('a center keeps to its own menu', () => {
  assert.equal(canOpen(PAGES, '/app/courses', 'CENTER_ADMIN', ['/app/profile']), false)
  assert.equal(canOpen(PAGES, '/app/profile', 'CENTER_ADMIN', ['/app/profile']), true)
})

test('home and unknown addresses are left to the router', () => {
  assert.equal(canOpen(PAGES, '/app', 'SUPPORT'), true)
  assert.equal(canOpen(PAGES, '/app/nothing', 'SUPPORT'), true)
})
