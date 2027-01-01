/** What this browser remembers about the signed-in person. Broken storage counts as empty, never as an error. */
export const TOKEN_KEY = 'manarah_token'
export const ACADEMY_KEY = 'manarah_academy'

/** The teacher's space head office is working in, `{ id, name, slug }`, or null. */
export function readAcademy() {
  try {
    const academy = JSON.parse(sessionStorage.getItem(ACADEMY_KEY) || 'null')
    return academy?.id ? academy : null
  } catch { return null }
}

export const leaveAcademy = () => sessionStorage.removeItem(ACADEMY_KEY)

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  leaveAcademy()
}
