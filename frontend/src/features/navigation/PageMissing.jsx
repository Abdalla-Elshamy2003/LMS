import { Link } from 'react-router-dom'
import { EmptyState } from '../../components/ui'

/** An address under /app that leads nowhere; the menu stays, so the way on is one click away. */
export default function PageMissing() {
  return (
    <div className="card">
      <EmptyState topic="search" title="الصفحة دي مش موجودة" hint="الرابط ممكن يكون قديم أو مكتوب غلط. اختار من القائمة أو ارجع للرئيسية."
        action={<Link to="/app" className="btn-primary">الرئيسية</Link>} />
    </div>
  )
}
