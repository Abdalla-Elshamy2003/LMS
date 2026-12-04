/**
 * Every generated illustration the app uses, in one place. Files live in public/illustrations and were
 * produced with the Koda image tools; each has a `.webp.json` sidecar recording the prompt that made it.
 * They are illustrative only and never presented as photos of real customers.
 */
const file = (name) => `/illustrations/${name}.webp`

export const ILLUSTRATIONS = {
  tourWelcome: file('tour-welcome'),
  authSide: file('auth-side'),
  notFound: file('not-found'),
  classroom: file('classroom'),
}

/** Page groups every dashboard screen belongs to (see `group` on the items in navigation/navConfig). */
export const PAGE_GROUPS = ['home', 'learning', 'assessment', 'people', 'money', 'comms']

/**
 * Page-header art per navigation layout and page group, all in one frame (royal-blue ground, subject on the
 * image's left so the inner edge can fade into the header). Missing pairs fall back in `artFor`.
 */
const PAGE_ART = {
  student: ['home', 'learning', 'assessment', 'people', 'money', 'comms'],
  parent: ['home', 'learning', 'assessment', 'money', 'comms'],
  teacher: ['home', 'learning', 'assessment', 'people', 'comms'],
  admin: ['home', 'learning', 'assessment', 'people', 'money', 'comms'],
  center: ['home', 'learning', 'people', 'money', 'comms'],
}

/** The header picture for a layout and group: the exact pair, else that layout's home picture. */
export function artFor(layout, group = 'home') {
  const groups = PAGE_ART[layout] || PAGE_ART.admin
  const owner = PAGE_ART[layout] ? layout : 'admin'
  return file(`page-${owner}-${groups.includes(group) ? group : 'home'}`)
}

/** Empty-state art by topic; unknown topics get the generic empty board. */
export const EMPTY_TOPICS = ['students', 'courses', 'exams', 'payments', 'attendance', 'messages', 'search', 'generic']

export const emptyArt = (topic) => file(`empty-${EMPTY_TOPICS.includes(topic) ? topic : 'generic'}`)
