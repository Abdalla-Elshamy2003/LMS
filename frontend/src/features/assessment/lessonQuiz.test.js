import test from 'node:test'
import assert from 'node:assert/strict'
import { clock, dueAt, leftAtEnd, parseClock } from './lessonQuiz.config.js'

const QS = [{ id: 1, atSeconds: 90 }, { id: 2, atSeconds: null }, { id: 3, atSeconds: 30 }]

test('a time is read as written, and a typo is not silently zero', () => {
  assert.equal(parseClock('3:20'), 200)
  assert.equal(parseClock('1:02:05'), 3725)
  assert.equal(parseClock('٣:٢٠'), 200)
  assert.equal(parseClock(' '), null)
  for (const bad of ['abc', '3:99', '-5', '3:']) assert.ok(Number.isNaN(parseClock(bad)), bad)
  assert.equal(clock(200), '3:20')
})

test('seeking past several questions asks them one by one, earliest first', () => {
  const met = new Set()
  assert.equal(dueAt(QS, met, 10), null)
  assert.equal(dueAt(QS, met, 120).id, 3)
  met.add(3)
  assert.equal(dueAt(QS, met, 120).id, 1)
})

test('jumping to the end leaves nothing out', () => {
  assert.deepEqual(leftAtEnd(QS, new Set([3])).map((c) => c.id), [1, 2])
})
