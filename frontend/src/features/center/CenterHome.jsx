import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarClock, CheckCircle2, CreditCard, GraduationCap, HandCoins, ScanLine, Users, Wallet } from 'lucide-react'
import { useResource } from '../../hooks/useResource'
import { EmptyState, HeroFact, Resource, Section, Skeleton, StatTile, Tag } from '../../components/ui'
import { Money, Notice } from './centerUi'
import HomeOnboarding from './HomeOnboarding'
import HomeToday from './HomeToday'
import { fmtDay, num } from './centerUtils'
import PageHero from '../../components/shell/PageHero'

const QUICK_LINKS = [
  { to: '/app/center/students', icon: Users, label: 'ضيف طلاب' },
  { to: '/app/center/cards', icon: CreditCard, label: 'اطبع كارتات' },
  { to: '/app/center/teachers', icon: GraduationCap, label: 'المدرسين' },
  { to: '/app/center/accounts', icon: Wallet, label: 'الحسابات' },
]

const asMoney = (value) => <Money value={value} />

/** The center's home: today's groups and how full they are, today's money, and the next books coming out. */
export default function CenterHome() {
  const overview = useResource('/center/overview')
  return <Resource resource={overview} skeleton={<HomeSkeleton />}>{(data) => <HomeBody data={data} />}</Resource>
}

function HomeBody({ data }) {
  const groupsToday = data.today.length
  return (
    <div className="space-y-6">
      <PageHero variant="welcome" group="home" title={data.centerName ? `أهلاً ${data.centerName}` : undefined}
        description={groupsToday ? `عندك النهارده ${num(groupsToday)} ${groupsToday === 1 ? 'مجموعة' : 'مجموعات'}` : 'مفيش مجموعات ميعادها النهارده'}
        actions={<Link to="/app/center/scan" className="btn-primary btn-lg w-full sm:w-auto"><ScanLine size={20} aria-hidden="true" /> ابدأ مسح الكارتات</Link>}>
        <HeroFact icon={CalendarClock} label="مجموعات النهارده" value={num(groupsToday)} />
        {data.presentToday != null && <HeroFact icon={CheckCircle2} label="حضروا النهارده" value={num(data.presentToday)} />}
        {data.collectedToday != null && <HeroFact icon={HandCoins} label="اتحصّل النهارده" value={<Money value={data.collectedToday} />} />}
      </PageHero>

      {data.teachers === 0 ? <HomeOnboarding /> : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <HomeToday date={data.date} groups={data.today} />

          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <StatTile icon={CheckCircle2} tone="success" label="حضروا النهارده" value={data.presentToday} to="/app/center/attendance" />
              <StatTile icon={HandCoins} tone="brand" label="اتحصّل النهارده" value={data.collectedToday} format={asMoney} to="/app/center/accounts" />
              <StatTile icon={Wallet} tone="sun" label="لسه متدفعش النهارده" value={data.outstandingToday} format={asMoney} to="/app/center/accounts" />
              <StatTile icon={Users} tone="mint" label="طلاب السنتر" value={data.students} to="/app/center/students"
                hint={`${num(data.teachers)} مدرس · ${num(data.groups)} مجموعة`} />
            </div>

            <Section title="الكتب اللي نازلة"
              action={<Link to="/app/center/books" className="btn-ghost btn-sm">كل الكتب <ArrowLeft size={14} aria-hidden="true" /></Link>}>
              {data.upcomingBooks.length === 0 ? <EmptyState compact topic="courses" title="مفيش كتب نازلة قريب." /> : (
                <ul className="divide-y divide-ink-100">
                  {data.upcomingBooks.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink-900">{b.title}</p>
                        <p className="text-xs text-ink-600">{b.teacherName || 'لكل الطلاب'} · {fmtDay(b.releaseDate, false)}</p>
                      </div>
                      <Tag tone="brand" className="shrink-0">{num(b.reserved)} حجز</Tag>
                    </li>
                  ))}
                </ul>
              )}
              {data.openReservations > 0 && <Notice tone="warning" className="mt-4">{num(data.openReservations)} حجز مستني الاستلام</Notice>}
            </Section>

            <nav aria-label="اختصارات السنتر" className="grid grid-cols-2 gap-3">
              {QUICK_LINKS.map(({ to, icon: Icon, label }) => (
                <Link key={to} to={to} className="btn-ghost justify-start px-4"><Icon size={18} aria-hidden="true" /> {label}</Link>
              ))}
            </nav>
          </div>
        </div>
      )}
    </div>
  )
}

function HomeSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="جارٍ التحميل">
      <Skeleton className="h-72 w-full rounded-3xl" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Skeleton className="h-80 w-full" />
        <div className="grid grid-cols-2 gap-4">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 w-full" />)}
        </div>
      </div>
    </div>
  )
}
