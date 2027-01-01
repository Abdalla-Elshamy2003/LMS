import axios from 'axios'
import { BLOCKED_NOTICE_KEY, isAccountBlocked, isAcademyUnavailable } from './apiError'
import { loginPath } from './returnTo'
import { TOKEN_KEY, clearSession, leaveAcademy, readAcademy } from './session'

const api = axios.create({ baseURL: '/api' })

/**
 * Client for deliberately public endpoints (QR verification, ...). It never sends credentials and never
 * redirects to /login on 401, so a visitor holding a stale session token can still use public pages.
 */
export const publicApi = axios.create({ baseURL: '/api/public' })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  const academy = readAcademy()
  // Head-office screens (control center, packages, contact requests), a student's own endpoints, a center's dashboard and the platform rental never run inside a teacher's space.
  if (academy && !/^\/(academies|auth|users\/me|public|admin|bundles|me|center|platform|leads)(\/|$)/.test(config.url)) config.headers['X-Academy-Id'] = academy.id
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || ''
    const inApp = location.pathname.startsWith('/app')
    const authenticating = /^\/auth\/(login|email-code)(\/|$)/.test(url)
    // Blocked while signed in (head office or the teacher just did it): the session ends and the sign-in page says
    // why. Matched on the code, since other 403s (a role not allowed, another teacher's space) must not sign anyone out.
    if (isAccountBlocked(err) && !authenticating) {
      try { sessionStorage.setItem(BLOCKED_NOTICE_KEY, err.response.data.message || '') } catch { /* the page still signs out */ }
      clearSession()
      if (inApp) location.href = '/login'
      return Promise.reject(err)
    }
    // The teacher's space head office was working in is gone: back to head office, still signed in.
    if (isAcademyUnavailable(err) && readAcademy()) {
      leaveAcademy()
      location.href = '/app'
      return Promise.reject(err)
    }
    // Only when it is this session that was refused: a late answer to an older token must not end a new sign-in.
    const sent = err.config?.headers?.Authorization
    const current = localStorage.getItem(TOKEN_KEY)
    if (err.response?.status === 401 && !authenticating && (!current || sent === `Bearer ${current}`)) {
      clearSession()
      // Only the signed-in app is bounced to login on an expired session. The startup /auth/me check is
      // skipped: the auth provider and route guards already handle it, and forcing a redirect there sent
      // anyone holding a stale token - e.g. a parent scanning a student's QR - to /login from public pages.
      if (!url.includes('/auth/me') && !url.includes('/auth/logout') && inApp) location.href = loginPath(location)
    }
    return Promise.reject(err)
  },
)

/**
 * Builds a same-origin file URL. Authentication is supplied by the server-issued HttpOnly,
 * SameSite=Strict file-session cookie; the bearer token is intentionally never put in the URL.
 */
export function fileUrl(key) {
  if (!key) return ''
  const academy = readAcademy()
  return `/api/files/${key}${academy ? `?academy=${encodeURIComponent(academy.id)}` : ''}`
}

export default api
