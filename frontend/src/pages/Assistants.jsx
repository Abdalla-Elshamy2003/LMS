import { Link } from 'react-router-dom'
import { useResource } from '../hooks/useResource'
import { EmptyState, Resource, SkeletonList } from '../components/ui'
import AssistantAccounts from '../features/assistant/AssistantAccounts'
import PageHero from '../components/shell/PageHero'

/** The teacher's shortcut to their assistants: create a login, suspend it, reset the password - one click from the sidebar. */
export default function Assistants() {
  const context = useResource('/academy-context')
  return (
    <>
      <PageHero title="المساعدون" description="أنشئ حساب لمساعدك بإيميله وكلمة مرور، وهو يدخل بيهم من صفحة الدخول العادية." />
      <Resource resource={context} skeleton={<SkeletonList rows={3} />}>
        {(academy) => (academy?.id
          ? <AssistantAccounts academyId={academy.id} />
          : (
            <div className="card">
              <EmptyState topic="students" title="لا توجد مساحة مدرس مرتبطة بحسابك"
                hint="المساعدون بيتضافوا داخل مساحة المدرس. لو انت مدير، افتح مساحة المدرس من صفحتها وادخل تاب المساعدون."
                action={<Link to="/app/academy" className="btn-soft">فتح صفحة المساحة</Link>} />
            </div>
          ))}
      </Resource>
    </>
  )
}
