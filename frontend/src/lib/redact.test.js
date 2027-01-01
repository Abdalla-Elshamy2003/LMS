import assert from 'node:assert/strict'
import { test } from 'node:test'
import { redactEvent, redactUrl } from './redact.js'

test('links that carry a secret are hidden, ordinary pages are not', () => {
  assert.equal(redactUrl('https://droos.com.co/reset-password?token=abc.DEF'), 'https://droos.com.co/reset-password?token=[hidden]')
  assert.equal(redactUrl('/student/verify/abc123?x=1'), '/student/verify/[hidden]?x=1')
  assert.equal(redactUrl('/app/gate/abc123'), '/app/gate/[hidden]')
  assert.equal(redactUrl('/app/checkin/abc123'), '/app/checkin/[hidden]')
  assert.equal(redactUrl('/c/abc123'), '/c/[hidden]')
  assert.equal(redactUrl('/app/courses/42?lesson=7'), '/app/courses/42?lesson=7')
  assert.equal(redactUrl(undefined), undefined)
})

test('an error report hides secrets in the page, the referrer and the steps before it', () => {
  const event = redactEvent({
    request: { url: 'https://d/reset-password?token=s1', query_string: 'token=s1', headers: { Referer: 'https://d/c/s2' } },
    breadcrumbs: [{ data: { from: '/c/s3', to: '/app/gate/s4' } }, { data: { url: '/api/x?token=s5' } }, { message: 'open /c/s6' }],
  })
  assert.equal(/s[1-6]\b/.test(JSON.stringify(event)), false)
})
