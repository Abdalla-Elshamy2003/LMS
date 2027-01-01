import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, CircleHelp, Menu } from 'lucide-react'
import { useAuth } from '../lib/auth'
import api from '../lib/api'
import { usePageMeta } from '../lib/seo'
import { Avatar, PageLoader } from './ui'
import GlobalSearch from './GlobalSearch'
import { Wordmark } from './Brand'
import MyTeachersBar from '../features/teachers/MyTeachersBar'
import Sidebar from '../features/navigation/Sidebar'
import { useCurrentPage } from '../features/navigation/useCurrentPage'
import { OWNER_ONLY_ITEMS, withoutItems } from '../features/navigation/navConfig'
import { useSidebarCollapsed } from '../features/navigation/useSidebarCollapsed'
import Tour from '../features/tour/Tour'
import TourProgress from '../features/tour/TourProgress'
import { useTour } from '../features/tour/useTour'
import { artFor } from '../lib/illustrations'
import { OwnerSubscriptionProvider } from '../features/platform-subscriptions/PlatformSubscriptionContext'
import { ownsSubscription } from '../features/platform-subscriptions/subscription'

const ACADEMY_KEY = 'manarah_academy'
const RAIL = 'bg-ink-900'
const ICON_BUTTON = 'relative h-11 w-11 shrink-0 place-items-center rounded-full border border-ink-200 bg-white text-ink-700 transition hover:border-brand-300 hover:text-brand-700'

const readScopedAcademy = () => {
  try { return JSON.parse(sessionStorage.getItem(ACADEMY_KEY) || 'null') } catch { return null }
}

/** Unread notification count, refreshed every 20 seconds while the app is open. */
function useUnreadCount(enabled) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!enabled) return
    let alive = true
    const load = () => api.get('/notifications/unread-count').then((r) => alive && setCount(r.data.count)).catch(() => {})
    load()
    const id = setInterval(load, 20000)
    return () => { alive = false; clearInterval(id) }
  }, [enabled])
  return count
}

function NotificationBell() {
  const count = useUnreadCount(true)
  const nav = useNavigate()
  return (
    <button type="button" data-tour="notifications" onClick={() => nav('/app/notifications')} className={`${ICON_BUTTON} grid`}
      aria-label={count > 0 ? `الإشعارات، ${count} غير مقروءة` : 'الإشعارات'}>
      <Bell size={20} aria-hidden="true" />
      {count > 0 && (
        <span aria-hidden="true" className="absolute -start-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white">
          <bdi dir="ltr">{count > 9 ? '9+' : count}</bdi>
        </span>
      )}
    </button>
  )
}

/** Whose space this is: a center's or a teacher's own name, else the droos wordmark. */
function useAcademy(isCenter) {
  const [academy, setAcademy] = useState(null)
  useEffect(() => {
    const request = isCenter
      ? api.get('/center/me').then((r) => ({ name: r.data.name, center: true }))
      : api.get('/academy-context').then((r) => r.data)
    request.then(setAcademy).catch(() => setAcademy({ unknown: true }))
  }, [isCenter])
  return academy
}

function SidebarBrand({ academy, scopedAcademy }) {
  const name = academy?.name || scopedAcademy?.name
  const caption = academy?.center ? 'لوحة إدارة السنتر' : academy?.name ? 'منصة المستر التعليمية' : 'نظام إدارة التعليم'
  return (
    <div className="min-w-0">
      {name
        ? <p className="truncate font-display text-lg font-extrabold leading-none text-white">{name}</p>
        : <Wordmark onDark className="block text-2xl" />}
      <p className="mt-1 text-xs text-brand-200">{caption}</p>
    </div>
  )
}

function LeaveAcademyButton() {
  const leave = () => { sessionStorage.removeItem(ACADEMY_KEY); window.location.assign('/app/academy') }
  return (
    <button type="button" onClick={leave} className="mt-3 w-full rounded-xl bg-sun-400 p-3 text-xs font-bold text-ink-950 transition hover:bg-sun-300">
      العودة للإدارة الرئيسية
    </button>
  )
}

export default function Layout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, toggleCollapsed] = useSidebarCollapsed()
  const isCenter = user?.role === 'CENTER_ADMIN'
  const academy = useAcademy(isCenter)
  const scopedAcademy = readScopedAcademy()

  const { sections: allSections, item: current, section, layout } = useCurrentPage()
  // A school's own teacher rents nothing, so the two rental pages leave their menu.
  const owner = ownsSubscription(user, academy)
  const sections = useMemo(() => (user?.role === 'TEACHER' && !owner ? withoutItems(allSections, OWNER_ONLY_ITEMS) : allSections), [allSections, owner, user?.role])
  const pageTitle = current?.label || 'الرئيسية'
  usePageMeta({ title: pageTitle, noindex: true })

  const tour = useTour({ userId: user?.id, layoutKey: layout, sections })
  // On phones the sidebar lives in a drawer, so a tour step that points into it opens the drawer first.
  const showSidebarForTour = useCallback((needed) => {
    if (window.matchMedia('(min-width: 1024px)').matches) return
    setMobileOpen(needed)
  }, [])

  useEffect(() => { if (!tour.active) setMobileOpen(false) }, [location.pathname, tour.active])

  const runAction = (action) => { if (action === 'logout') logout() }
  const sidebarProps = {
    sections, onAction: runAction,
    brand: <SidebarBrand academy={academy} scopedAcademy={scopedAcademy} />,
    banner: scopedAcademy && <LeaveAcademyButton />,
    footer: (isCollapsed) => <TourProgress tour={tour} collapsed={isCollapsed} />,
  }

  return (
    <OwnerSubscriptionProvider owner={owner}>
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[80] focus:rounded-full focus:bg-ink-950 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white">
        تخطّي إلى المحتوى
      </a>

      {/* Desktop rail (on the right in RTL), collapsible to icons */}
      <aside className={`fixed inset-y-0 start-0 z-30 hidden transition-[width] duration-200 lg:block ${RAIL} ${collapsed ? 'w-20' : 'w-64'}`}>
        <Sidebar {...sidebarProps} idPrefix="desktop-nav" collapsible collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
      </aside>

      {/* Mobile drawer: always expanded, closes on navigation */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-ink-950/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />
            <motion.aside className={`fixed inset-y-0 start-0 z-50 w-72 max-w-[85vw] lg:hidden ${RAIL}`}
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 360, damping: 36 }}>
              <Sidebar {...sidebarProps} idPrefix="mobile-nav" onNavigate={() => setMobileOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className={`app-main transition-[padding] duration-200 ${collapsed ? 'lg:ps-20' : 'lg:ps-64'}`}>
        <header className="sticky top-0 z-20 border-b border-ink-200 bg-white">
          <div className="flex items-center gap-2 px-4 py-3 sm:gap-3 sm:px-6">
            <button type="button" onClick={() => setMobileOpen(true)} aria-label="فتح القائمة" className={`${ICON_BUTTON} grid lg:hidden`}>
              <Menu size={20} aria-hidden="true" />
            </button>
            <div className="min-w-0 flex-1">
              {/* The page's own h1 lives in its PageHero; the bar names where you are in the menu. */}
              <p className="truncate text-xs font-semibold text-ink-500">{section?.title || 'الرئيسية'}</p>
              <p className="truncate font-display text-lg font-extrabold leading-tight text-ink-900">{pageTitle}</p>
            </div>
            {!isCenter && <span data-tour="search"><GlobalSearch /></span>}
            {!isCenter && <NotificationBell />}
            <button type="button" data-tour="tour-button" onClick={tour.start} aria-label="جولة تعريفية" title="جولة تعريفية" className={`${ICON_BUTTON} hidden sm:grid`}>
              {/* On phones the tour is in the menu; here it would cut the page title short. */}
              <CircleHelp size={20} aria-hidden="true" />
            </button>
            <NavLink to="/app/profile" aria-label="فتح الملف الشخصي"
              className="flex min-h-[44px] items-center gap-2.5 rounded-full border border-ink-200 bg-white py-1 pe-1 ps-1 transition hover:border-brand-300 sm:ps-4">
              <span className="hidden text-end sm:block">
                <span className="block text-sm font-bold leading-none text-ink-900">{user?.fullName}</span>
                <span className="mt-1 block text-[11px] text-ink-500">{user?.roleArabic}</span>
              </span>
              <Avatar name={user?.fullName} size={36} />
            </NavLink>
          </div>
          {user?.role === 'STUDENT' && <MyTeachersBar />}
        </header>

        <main id="main" tabIndex={-1} className="px-4 py-6 outline-none sm:px-6 lg:px-8">
          {/* Opacity only: a transform here would trap fixed-position layers (dialogs, menus) inside the page. */}
          <motion.div key={location.pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
            <Suspense fallback={<PageLoader />}><Outlet /></Suspense>
          </motion.div>
        </main>
      </div>

      <Tour tour={tour} art={artFor(layout, 'home')} onNeedSidebar={showSidebarForTour} />
    </div>
    </OwnerSubscriptionProvider>
  )
}
