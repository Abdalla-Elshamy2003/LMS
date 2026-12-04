import { Hero } from '../ui/Hero'
import { artFor } from '../../lib/illustrations'
import { useCurrentPage } from '../../features/navigation/useCurrentPage'

/**
 * The header for every signed-in page. Title, description and picture default to the current menu item and
 * the user's role; pass props only to override them (e.g. a course's own title on its detail page).
 *
 *   <PageHero />                                    the page as named in the menu
 *   <PageHero title={course.title} group="learning" actions={…} />
 *   <PageHero variant="welcome" title="أهلاً …">{facts}</PageHero>
 */
export default function PageHero({ title, description, group, actions, children, variant = 'page' }) {
  const { layout, item } = useCurrentPage()
  return (
    <Hero
      variant={variant}
      title={title ?? item?.label ?? 'الرئيسية'}
      description={description ?? item?.description}
      art={artFor(layout, group ?? item?.group ?? 'home')}
      actions={actions}
    >
      {children}
    </Hero>
  )
}
