import PageHero from '../../components/shell/PageHero'

/** The welcome header every role dashboard opens with: taller, greets by name, and holds the day's quick facts. */
export default function DashboardBanner({ user, description, actions, children }) {
  return (
    <PageHero variant="welcome" title={`أهلاً ${user.fullName}`} description={description} group="home" actions={actions}>
      {children}
    </PageHero>
  )
}
