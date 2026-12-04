import { InkBanner } from '../../components/ui'
import { BANNER_BY_LAYOUT } from '../../lib/illustrations'
import { layoutKeyFor } from '../navigation/navConfig'

/** The greeting every role dashboard opens with; the illustration follows the role's navigation layout. */
export default function DashboardBanner({ user, description, children }) {
  return (
    <InkBanner title={`أهلاً ${user.fullName}`} description={description} art={BANNER_BY_LAYOUT[layoutKeyFor(user.role)]}>
      {children}
    </InkBanner>
  )
}
