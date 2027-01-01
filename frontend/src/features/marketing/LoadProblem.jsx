import { Link } from 'react-router-dom'
import { ErrorState } from '../../components/ui'
import BoardNotice from '../../components/BoardNotice'

/** A public page whose content did not load: gone for good says so; an outage offers a retry on the same page. */
export default function LoadProblem({ missing, title, hint, onRetry }) {
  if (!missing) return <div className="grid min-h-screen place-items-center"><ErrorState message="الصفحة ماحمّلتش. اتأكد من النت وجرّب تاني." onRetry={onRetry} /></div>
  return <BoardNotice title={title} text={hint}><Link to="/" className="btn-primary">الرئيسية</Link></BoardNotice>
}
