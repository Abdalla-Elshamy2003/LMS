const KEY = 'manarah_academy'

/** Head office steps into a teacher's own workspace: remembers which one, then opens `path` inside it. */
export function enterWorkspace(academy, path = '/app/courses') {
  sessionStorage.setItem(KEY, JSON.stringify({ id: academy.academyId, name: academy.name, slug: academy.slug }))
  window.location.href = path
}

/** Forgets the workspace if it is the one that was just deleted. */
export function leaveWorkspace(academyId) {
  const scoped = JSON.parse(sessionStorage.getItem(KEY) || 'null')
  if (scoped && String(scoped.id) === String(academyId)) sessionStorage.removeItem(KEY)
}
