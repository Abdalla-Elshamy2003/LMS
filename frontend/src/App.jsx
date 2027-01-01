import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { PageLoader } from './components/ui'
import { loginPath } from './lib/returnTo'
import Layout from './components/Layout'
import ConnectionNotice from './components/ConnectionNotice'
import PageGate from './features/navigation/PageGate'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'

// Every page below is split into its own chunk: a visitor only downloads the code for the screen they
// open. Public marketing pages (some pull in Three.js) and the signed-in app screens both benefit -
// the initial bundle is just the shell, auth screens and router.
const Landing = lazy(() => import('./pages/TeacherLanding'))
const Home = lazy(() => import('./pages/Home'))
const Features = lazy(() => import('./pages/Features'))
const BundleLanding = lazy(() => import('./pages/BundleLanding'))
const PackageCheckout = lazy(() => import('./pages/PackageCheckout'))
const About = lazy(() => import('./pages/About'))
const Legal = lazy(() => import('./pages/Legal'))
const Contact = lazy(() => import('./pages/Contact'))
const ApplicationStatus = lazy(() => import('./pages/ApplicationStatus'))
const Plans = lazy(() => import('./pages/Plans'))
const SuccessStories = lazy(() => import('./pages/SuccessStories'))
const Blog = lazy(() => import('./pages/Blog'))
const BlogPost = lazy(() => import('./pages/BlogPost'))
const TeacherProfile = lazy(() => import('./pages/TeacherProfile'))
const Checkout = lazy(() => import('./pages/Checkout'))
const VerifyCertificate = lazy(() => import('./pages/VerifyCertificate'))
const StudentVerifyPage = lazy(() => import('./features/student-verification/StudentVerifyPage'))

const CheckIn = lazy(() => import('./pages/CheckIn'))
const GateScan = lazy(() => import('./pages/GateScan'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Students = lazy(() => import('./pages/Students'))
const StudentProfile = lazy(() => import('./pages/StudentProfile'))
const Courses = lazy(() => import('./pages/Courses'))
const CourseDetail = lazy(() => import('./pages/LessonWorkspace'))
const LearningHub = lazy(() => import('./components/LearningHub'))
const Schedule = lazy(() => import('./pages/Schedule'))
const Attendance = lazy(() => import('./pages/Attendance'))
const Exams = lazy(() => import('./pages/Exams'))
const Homework = lazy(() => import('./pages/Homework'))
const Payments = lazy(() => import('./pages/Payments'))
const Leaderboard = lazy(() => import('./pages/Leaderboard'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Rules = lazy(() => import('./pages/Rules'))
const Audit = lazy(() => import('./pages/Audit'))
const Staff = lazy(() => import('./pages/Staff'))
const Leads = lazy(() => import('./pages/Leads'))
const Certificates = lazy(() => import('./pages/Certificates'))
const SupportCenter = lazy(() => import('./pages/SupportCenter'))
const FamilyFinance = lazy(() => import('./pages/FamilyFinance'))
const AccountProfile = lazy(() => import('./pages/AccountProfile'))
const Campaigns = lazy(() => import('./pages/Campaigns'))
const AcademySettings = lazy(() => import('./pages/AcademySettings'))
const Community = lazy(() => import('./pages/Community'))
const PaymentReturn = lazy(() => import('./pages/PaymentReturn'))
const GateLog = lazy(() => import('./pages/GateLog'))
const CardScanner = lazy(() => import('./pages/CardScanner'))
const CardPrint = lazy(() => import('./pages/CardPrint'))
const Places = lazy(() => import('./pages/Places'))
const Reports = lazy(() => import('./pages/Reports'))
const SubscriptionPlansPage = lazy(() => import('./pages/SubscriptionPlansPage'))
const AssistantDesk = lazy(() => import('./pages/AssistantDesk'))
const Bundles = lazy(() => import('./pages/Bundles'))
const ControlCenter = lazy(() => import('./pages/ControlCenter'))
const TeacherStudio = lazy(() => import('./pages/TeacherStudio'))
const BlocksPage = lazy(() => import('./pages/BlocksPage'))
const MyPackage = lazy(() => import('./pages/MyPackage'))
const MyPayments = lazy(() => import('./pages/MyPayments'))
const MySubscription = lazy(() => import('./pages/MySubscription'))
const MySubscriptionRenew = lazy(() => import('./pages/MySubscriptionRenew'))
const Settlements = lazy(() => import('./pages/Settlements'))
const InvoicePage = lazy(() => import('./pages/InvoicePage'))
const Assistants = lazy(() => import('./pages/Assistants'))
const CenterPass = lazy(() => import('./features/center/CenterPass'))
const CenterScan = lazy(() => import('./features/center/CenterScan'))
const CenterAttendance = lazy(() => import('./features/center/CenterAttendance'))
const CenterTeachers = lazy(() => import('./features/center/CenterTeachers'))
const CenterStudents = lazy(() => import('./features/center/CenterStudents'))
const CenterCards = lazy(() => import('./features/center/CenterCards'))
const CenterAccounts = lazy(() => import('./features/center/CenterAccounts'))
const CenterBooks = lazy(() => import('./features/center/CenterBooks'))
const CenterSettings = lazy(() => import('./features/center/CenterSettings'))
const CentersAdmin = lazy(() => import('./features/center/CentersAdmin'))
const AdminsAdmin = lazy(() => import('./features/center/AdminsAdmin'))

const PageMissing = lazy(() => import('./features/navigation/PageMissing'))
const NotFound = lazy(() => import('./pages/NotFound'))

function Protected({ children }) {
  const { user, loading, unreachable, retry } = useAuth()
  const location = useLocation()
  if (!user && unreachable) return <ConnectionNotice onRetry={retry} pending={loading} />
  if (loading) return <div className="min-h-screen grid place-items-center"><PageLoader /></div>
  if (!user) return <Navigate to={loginPath(location)} replace />
  return children
}

function FullPageLoader() {
  return <div className="min-h-screen grid place-items-center bg-white"><PageLoader /></div>
}

/** A lazily loaded full-screen page (no app shell around it). */
const standalone = (element) => <Suspense fallback={<FullPageLoader />}>{element}</Suspense>

export default function App() {
  return (
    <Routes>
      <Route path="/" element={standalone(<Home />)} />
      <Route path="/t/:slug" element={standalone(<Landing />)} />
      <Route path="/features" element={standalone(<Features />)} />
      <Route path="/packages/:slug" element={standalone(<BundleLanding />)} />
      <Route path="/packages/:slug/checkout" element={standalone(<PackageCheckout />)} />
      {/* The pricing page was retired; old links land on the home page. */}
      <Route path="/pricing" element={<Navigate to="/" replace />} />
      {/* Platform subscription plans for teachers and centers (what they pay Droos), distinct from the retired page above. */}
      <Route path="/plans" element={standalone(<Plans />)} />
      <Route path="/about" element={standalone(<About />)} />
      <Route path="/privacy" element={standalone(<Legal kind="privacy" />)} />
      <Route path="/terms" element={standalone(<Legal kind="terms" />)} />
      <Route path="/refund" element={standalone(<Legal kind="refund" />)} />
      <Route path="/contact" element={standalone(<Contact />)} />
      {/* A visitor's own platform subscription application: its status and invoice, opened from this tab's session. */}
      <Route path="/application-status" element={standalone(<ApplicationStatus />)} />
      <Route path="/success-stories" element={standalone(<SuccessStories />)} />
      <Route path="/blog" element={standalone(<Blog />)} />
      <Route path="/blog/:slug" element={standalone(<BlogPost />)} />
      <Route path="/teachers/:id" element={standalone(<TeacherProfile />)} />
      <Route path="/checkout/:courseId" element={standalone(<Checkout />)} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify/:code" element={standalone(<VerifyCertificate />)} />
      {/* Public on purpose: the QR on a student's card/phone lands here and must never require login. */}
      <Route path="/student/verify/:token" element={standalone(<StudentVerifyPage />)} />
      <Route path="/app/checkin/:token" element={standalone(<CheckIn />)} />
      <Route path="/app/gate/:token" element={standalone(<GateScan />)} />
      {/* A center student's card: public like the one above; a signed-in center that opens it records attendance. */}
      <Route path="/c/:token" element={standalone(<CenterPass />)} />
      <Route path="/app" element={<Protected><Layout /></Protected>}>
        <Route element={<PageGate />}>
          <Route index element={<Dashboard />} />
          <Route path="students" element={<Students />} />
          <Route path="students/:id" element={<StudentProfile />} />
          <Route path="profile" element={<AccountProfile />} />
          <Route path="academic-profile" element={<StudentProfile />} />
          <Route path="family" element={<Dashboard />} />
          <Route path="family/finance" element={<FamilyFinance />} />
          <Route path="courses" element={<Courses />} />
          <Route path="payment/return" element={<PaymentReturn />} />
          <Route path="learning" element={<LearningHub />} />
          <Route path="schedule" element={<Schedule />} />
          <Route path="courses/:id" element={<CourseDetail />} />
          <Route path="attendance" element={<Attendance />} />
          <Route path="gate-log" element={<GateLog />} />
          <Route path="card-scanner" element={<CardScanner />} />
          <Route path="cards" element={<CardPrint />} />
          <Route path="places" element={<Places />} />
          <Route path="reports" element={<Reports />} />
          <Route path="subscriptions" element={<SubscriptionPlansPage />} />
          <Route path="exams" element={<Exams />} />
          <Route path="homework" element={<Homework />} />
          <Route path="payments" element={<Payments />} />
          <Route path="staff" element={<Staff />} />
          <Route path="leads" element={<Leads />} />
          <Route path="certificates" element={<Certificates />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="support" element={<SupportCenter />} />
          <Route path="community" element={<Community />} />
          <Route path="campaigns" element={<Campaigns />} />
          <Route path="academy" element={<AcademySettings />} />
          <Route path="bundles" element={<Bundles />} />
          <Route path="control" element={<ControlCenter />} />
          {/* One teacher on one page: "new" makes the teacher with their courses, an id edits them. */}
          <Route path="control/teachers/:academyId" element={<TeacherStudio />} />
          <Route path="blocks" element={<BlocksPage />} />
          <Route path="my-package" element={<MyPackage />} />
          {/* A student's invoices; the payment gateway sends them back to an invoice's own page. */}
          <Route path="my-payments" element={<MyPayments />} />
          <Route path="my-payments/:id" element={<InvoicePage />} />
          {/* «اشتراكي»: the platform rental of a TEACHER or CENTER_ADMIN (the page notices other roles itself). */}
          <Route path="my-subscription" element={<MySubscription />} />
          {/* Renewing it (design 15): the summary, InstaPay steps and the receipt form, opened from «اشتراكي». */}
          <Route path="my-subscription/renew" element={<MySubscriptionRenew />} />
          {/* «التسويات والأرباح»: the 30/70 sales share of a TEACHER or CENTER_ADMIN (the page notices other roles itself). */}
          <Route path="settlements" element={<Settlements />} />
          <Route path="assistant" element={<AssistantDesk />} />
          <Route path="assistants" element={<Assistants />} />
          <Route path="rules" element={<Rules />} />
          <Route path="audit" element={<Audit />} />
          <Route path="centers" element={<CentersAdmin />} />
          <Route path="admins" element={<AdminsAdmin />} />
          <Route path="center/scan" element={<CenterScan />} />
          <Route path="center/attendance" element={<CenterAttendance />} />
          <Route path="center/teachers" element={<CenterTeachers />} />
          <Route path="center/students" element={<CenterStudents />} />
          <Route path="center/cards" element={<CenterCards />} />
          <Route path="center/accounts" element={<CenterAccounts />} />
          <Route path="center/books" element={<CenterBooks />} />
          <Route path="center/settings" element={<CenterSettings />} />
          <Route path="*" element={<PageMissing />} />
        </Route>
      </Route>
      <Route path="*" element={standalone(<NotFound />)} />
    </Routes>
  )
}
