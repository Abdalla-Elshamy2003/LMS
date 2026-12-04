import { useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { buildNavigation, currentItem, currentSection, layoutKeyFor } from './navConfig'

/**
 * Where the signed-in user is: their navigation layout (student, parent, teacher, admin, center), the menu
 * sections they see, and the current page's menu item and section. One source for the shell, page headers and tour.
 */
export function useCurrentPage() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const sections = useMemo(() => buildNavigation(user?.role), [user?.role])
  const item = currentItem(sections, pathname)
  return {
    user,
    layout: layoutKeyFor(user?.role),
    sections,
    item,
    section: currentSection(sections, item),
  }
}
