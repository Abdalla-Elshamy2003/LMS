import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api from './api'
import { TOKEN_KEY, clearSession, leaveAcademy } from './session'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const [unreachable, setUnreachable] = useState(false)

  /** Asks the server who this is. Only its refusal ends the session: an outage keeps it and offers a retry. */
  const restore = useCallback(() => {
    if (!localStorage.getItem(TOKEN_KEY)) { setUnreachable(false); setLoading(false); return }
    setLoading(true)
    api.get('/auth/me')
      .then((res) => { setUser(res.data); setUnreachable(false) })
      // The API client has already dropped a refused or blocked session, so a token still here means no clear answer.
      .catch(() => setUnreachable(Boolean(localStorage.getItem(TOKEN_KEY))))
      .finally(() => setLoading(false))
  }, [])
  useEffect(restore, [restore])
  useEffect(() => {
    if (!unreachable) return
    window.addEventListener('online', restore)
    return () => window.removeEventListener('online', restore)
  }, [unreachable, restore])

  const login = async (email, password) => {
    leaveAcademy()
    const res = await api.post('/auth/login', { email, password })
    localStorage.setItem(TOKEN_KEY, res.data.accessToken)
    setUser(res.data.user); setUnreachable(false)
    return res.data.user
  }

  // Used right after self-registration: the register endpoint already hands back a valid
  // access token, so we skip a second round-trip to /auth/login and just fetch the profile.
  const loginWithToken = async (accessToken) => {
    leaveAcademy()
    localStorage.setItem(TOKEN_KEY, accessToken)
    const res = await api.get('/auth/me')
    setUser(res.data); setUnreachable(false)
    return res.data
  }

  // A student with several teachers has a seat in each teacher's space. Moving between them swaps the session
  // (the server also re-issues the cookie videos are fetched with) and reloads, so nothing from the previous
  // teacher lingers in memory.
  const adoptSession = (accessToken, target = '/app') => {
    localStorage.setItem(TOKEN_KEY, accessToken)
    leaveAcademy()
    location.href = target
  }
  const switchTeacher = async (userId, target) => {
    const { data } = await api.post('/me/teachers/switch', { userId })
    adoptSession(data.accessToken, target)
  }
  const joinTeacher = async (slug, courseId, target) => {
    const { data } = await api.post('/me/teachers/join', { slug, courseId })
    adoptSession(data.accessToken, target)
  }

  const logout = async () => {
    try { await api.post('/auth/logout') } catch { /* local state is still cleared */ }
    Object.keys(sessionStorage).filter(key => key.startsWith('manarah-homework-')).forEach(key => sessionStorage.removeItem(key))
    clearSession()
    location.href = '/login'
  }

  return (
    <AuthContext.Provider value={{ user, loading, unreachable, retry: restore, login, loginWithToken, logout, switchTeacher, joinTeacher }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
