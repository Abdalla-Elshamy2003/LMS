const AUTH_PAGES = /^\/(login|register|forgot-password|reset-password)(\/|$)/

/**
 * Where to go after signing in: the requested page when it is a page of this site, else the dashboard.
 * Anything a browser could read as another site ("//host", "/\host", control characters) is refused.
 */
export function safeReturnTo(requested, fallback = '/app') {
  if (typeof requested !== 'string' || !/^\/(?![/\\])[^\\\u0000-\u001f]*$/.test(requested)) return fallback
  const url = new URL(requested, 'https://app.invalid')
  if (url.origin !== 'https://app.invalid' || url.pathname.startsWith('//') || AUTH_PAGES.test(url.pathname)) return fallback
  return url.pathname + url.search + url.hash
}

/** The sign-in page, remembering the page the person was on. */
export function loginPath({ pathname, search = '', hash = '' }) {
  const target = safeReturnTo(pathname + search + hash)
  return target === '/app' ? '/login' : `/login?returnTo=${encodeURIComponent(target)}`
}
