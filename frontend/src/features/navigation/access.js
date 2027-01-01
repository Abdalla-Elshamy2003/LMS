/** Pages reached from another page rather than the menu, with the roles that have a reason to open them. */
const DETAIL_PAGES = [
  { to: '/app/students/', roles: ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'TEACHER', 'ASSISTANT', 'CONTENT_MANAGER', 'PARENT', 'STUDENT'] },
  { to: '/app/academic-profile', roles: ['STUDENT'] },
  { to: '/app/payment/return', roles: 'ALL' },
]

const covers = (to, pathname) => (to.endsWith('/') ? pathname.startsWith(to) && pathname !== to : pathname === to || pathname.startsWith(`${to}/`))

/**
 * Whether `role` may open `pathname`. `pages` are the menu's pages (`{ to, roles }`); the most specific one decides,
 * and an unknown address is left to the router. A center has its own menu, so "ALL" there means only what it lists.
 */
export function canOpen(pages, pathname, role, ownPages = null) {
  if (pathname === '/app' || pathname === '/app/') return true
  const page = [...DETAIL_PAGES, ...pages]
    .filter((p) => p.to !== '/app' && covers(p.to, pathname))
    .sort((a, b) => b.to.length - a.to.length)[0]
  if (!page) return true
  if (page.roles !== 'ALL') return page.roles.includes(role)
  return !ownPages || ownPages.includes(page.to)
}
