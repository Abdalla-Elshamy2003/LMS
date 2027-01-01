import test from 'node:test'
import assert from 'node:assert/strict'
import { groupCourses } from './courseOptions.js'

test('names the teacher only where titles repeat', () => {
  const groups = groupCourses([
    { id: 1, title: 'فيزياء ٣ث', subject: 'فيزياء', teacherName: 'أ. سارة' },
    { id: 2, title: 'فيزياء ٣ث', subject: 'فيزياء', teacherName: 'أ. أحمد' },
    { id: 3, title: 'جبر', subject: 'رياضيات', teacherName: 'أ. منى' },
  ])
  assert.deepEqual(groups.map((g) => g.subject), ['رياضيات', 'فيزياء'])
  assert.deepEqual(groups[0].options, [{ value: '3', label: 'جبر' }])
  assert.deepEqual(groups[1].options.map((o) => o.label), ['فيزياء ٣ث — أ. أحمد', 'فيزياء ٣ث — أ. سارة'])
})

test('courses without a subject come last, and nothing breaks without a teacher', () => {
  const groups = groupCourses([{ id: 1, title: 'عام' }, { id: 2, title: 'عام' }, { id: 3, title: 'نحو', subject: 'عربي' }])
  assert.deepEqual(groups.map((g) => g.subject), ['عربي', 'مواد أخرى'])
  assert.deepEqual(groups[1].options.map((o) => o.label), ['عام', 'عام'])
})
