import test from 'node:test'
import assert from 'node:assert/strict'
import { asCourse, blankCourse, courseProblem, coursePayload } from './studio.model.js'

test('a new course needs a name and a price, or the free choice', () => {
  const c = blankCourse()
  assert.equal(courseProblem(c), 'اكتب اسم الكورس')
  assert.match(courseProblem({ ...c, title: 'كيمياء' }), /اكتب السعر/)
  assert.equal(courseProblem({ ...c, title: 'كيمياء', free: true }), '')
})

test('editing and saving a course sends its price, never a silent zero', () => {
  const saved = asCourse({ id: 1, title: 'كيمياء', price: 150, status: 'ACTIVE' })
  assert.equal(coursePayload(saved).price, 150)
  assert.equal(coursePayload({ ...saved, price: '' }).price, null)
  assert.equal(coursePayload(asCourse({ id: 1, title: 'x', price: 0 })).price, 0)
})
