import test from 'node:test'
import assert from 'node:assert/strict'
import { NO_FILTERS, courseOptions, filterSlots, teacherOptions } from './scheduleFilters.js'

const slots = [
  { id: 1, teacherId: 7, teacherName: 'منى', courseId: 1, courseTitle: 'أ', subject: 'فيزياء', dayOfWeek: 0 },
  { id: 2, teacherId: 7, teacherName: 'منى', courseId: 1, courseTitle: 'أ', subject: 'فيزياء', dayOfWeek: 3 },
  { id: 3, teacherId: 8, teacherName: 'أحمد', courseId: 2, courseTitle: 'ب', subject: 'كيمياء', dayOfWeek: 0 },
]
const ids = (filters) => filterSlots(slots, { ...NO_FILTERS, ...filters }).map((s) => s.id)

test('filters combine, and Sunday (0) is a real day', () => {
  assert.deepEqual(ids({}), [1, 2, 3])
  assert.deepEqual(ids({ day: '0' }), [1, 3])
  assert.deepEqual(ids({ day: '0', teacherId: '7' }), [1])
  assert.deepEqual(ids({ subject: 'كيمياء' }), [3])
})

test('choices come from the schedule itself, once each', () => {
  assert.deepEqual(teacherOptions(slots).map((t) => t.label), ['أحمد', 'منى'])
  assert.deepEqual(courseOptions(slots, '7').map((c) => c.id), [1])
  assert.equal(courseOptions(slots, '').length, 2)
})
