import { Link } from 'react-router-dom'
import { usePageMeta } from '../lib/seo'
import { ILLUSTRATIONS } from '../lib/illustrations'
import BoardNotice from '../components/BoardNotice'

/** The address leads nowhere: say so, and offer the two places people were most likely heading. */
export default function NotFound() {
  usePageMeta({ title: 'الصفحة مش موجودة', noindex: true })
  return (
    <BoardNotice art={ILLUSTRATIONS.notFound} title="الصفحة دي مش على السبورة"
      text="الرابط ممكن يكون اتكتب غلط، أو الصفحة اتنقلت من مكانها. ارجع للرئيسية أو ادخل على حسابك وكمّل من هناك.">
      <Link to="/" className="btn-primary">الرئيسية</Link>
      <Link to="/login" className="btn-ghost">تسجيل الدخول</Link>
    </BoardNotice>
  )
}
