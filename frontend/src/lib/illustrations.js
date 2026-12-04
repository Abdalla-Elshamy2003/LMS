/**
 * Every generated illustration the app uses, in one place. Files live in public/illustrations and were
 * produced with the Koda image tools; each has a `.webp.json` sidecar recording the prompt that made it.
 * They are illustrative only and never presented as photos of real customers.
 * A `null` entry is allowed: the components that take art (EmptyState, Tour, InkBanner) render without it.
 */
const file = (name) => `/illustrations/${name}.webp`

export const ILLUSTRATIONS = {
  tourWelcome: file('tour-welcome'),
  emptyGeneric: file('empty-generic'),
  authSide: file('auth-side'),
  notFound: file('not-found'),
  classroom: file('classroom'),
  bannerStudent: file('banner-student'),
  bannerTeacher: file('banner-teacher'),
  bannerParent: file('banner-parent'),
}

/** Dashboard banner art by navigation layout (see navigation/navConfig layoutKeyFor). */
export const BANNER_BY_LAYOUT = {
  student: ILLUSTRATIONS.bannerStudent,
  parent: ILLUSTRATIONS.bannerParent,
  teacher: ILLUSTRATIONS.bannerTeacher,
  admin: ILLUSTRATIONS.bannerTeacher,
  center: ILLUSTRATIONS.bannerTeacher,
}
