import test from 'node:test'
import assert from 'node:assert/strict'
import { loginPath, safeReturnTo } from './returnTo.js'

test('pages of this site are kept, with their query', () => {
  assert.equal(safeReturnTo('/app/my-payments/12?tab=a#x'), '/app/my-payments/12?tab=a#x')
  assert.equal(safeReturnTo('/checkout/5'), '/checkout/5')
})

test('other sites and sign-in pages fall back to the dashboard', () => {
  for (const bad of [null, '', 'app', 'https://evil.example', '//evil.example', '/\\evil.example', '/a\\b', '/\t/evil.example', '/..//evil.example', 'javascript:alert(1)', '/login?returnTo=/app', '/register'])
    assert.equal(safeReturnTo(bad), '/app', String(bad))
})

test('the sign-in link remembers the page, and stays short for the dashboard', () => {
  assert.equal(loginPath({ pathname: '/app/exams', search: '?id=3' }), '/login?returnTo=%2Fapp%2Fexams%3Fid%3D3')
  assert.equal(loginPath({ pathname: '/app' }), '/login')
})
