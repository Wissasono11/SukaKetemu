import { useEffect, lazy, Suspense } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useSearchParams,
  useLocation,
} from 'react-router-dom'
import { Toaster } from 'sileo'
import BerandaUtama from './pages/BerandaUtama'
import AuthErrorPage from './pages/AuthErrorPage'
import StaffLoginPage from './pages/StaffLoginPage'
import UnauthenticatedPage from './pages/UnauthenticatedPage'
import { AuthProvider, useAuthSession } from './hooks/useAuthSession'
import { IdleWarningModal } from './components/auth/IdleWarningModal'
import { isStaffLandingHost } from './config/portal'
import type { InitialReportLocation } from './pages/LaporBarang'
import type { ReportType } from './types/lostFound'

const LaporBarang = lazy(() => import('./pages/LaporBarang'))
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'))
const StaffLandingPage = lazy(() => import('./pages/StaffLandingPage'))

function DashboardRoute() {
  const { status, user } = useAuthSession()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const staffLanding = isStaffLandingHost()

  const isLegacyLapor = searchParams.get('page') === 'lapor'

  useEffect(() => {
    if (isLegacyLapor) {
      const type: ReportType = searchParams.get('type') === 'found' ? 'found' : 'lost'
      navigate(`/lapor?type=${type}`, { replace: true })
    }
  }, [isLegacyLapor, searchParams, navigate])

  const handleNavigateToLapor = (
    type: ReportType = 'lost',
    location?: InitialReportLocation
  ) => {
    navigate(`/lapor?type=${type}`, {
      state: location ? { initialLocation: location } : undefined,
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (isLegacyLapor) {
    return <div className="min-h-screen bg-[#F8FAFC]" aria-busy="true" />
  }

  if (status === 'loading') {
    if (staffLanding) {
      return (
        <Suspense fallback={<div className="min-h-screen bg-[#14261B]" />}>
          <StaffLandingPage />
        </Suspense>
      )
    }
    return <div className="min-h-screen bg-[#F8FAFC]" aria-busy="true" />
  }

  if (status === 'unauthenticated') {
    if (staffLanding) {
      return (
        <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
          <StaffLandingPage />
        </Suspense>
      )
    }
    return <UnauthenticatedPage />
  }

  if (staffLanding) {
    if (user.role === 'ADMIN') {
      return <Navigate to="/admin" replace />
    }
    if (user.role === 'SATPAM') {
      return <Navigate to="/operasional" replace />
    }
  }

  return <BerandaUtama onNavigateToLapor={handleNavigateToLapor} />
}

function LaporRoute() {
  const { status } = useAuthSession()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()

  if (status === 'loading') {
    return <div className="min-h-screen bg-[#F8FAFC]" aria-busy="true" />
  }

  if (status === 'unauthenticated') {
    return <UnauthenticatedPage />
  }

  const reportType: ReportType = searchParams.get('type') === 'found' ? 'found' : 'lost'
  const rawReturnTo = searchParams.get('returnTo')
  const returnPath =
    rawReturnTo === '/operasional' || rawReturnTo === '/admin' ? rawReturnTo : '/dashboard'
  const state = location.state as { initialLocation?: InitialReportLocation } | null
  const initialLocation = state?.initialLocation

  const handleReturn = () => {
    navigate(returnPath)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <LaporBarang
        key={`${reportType}-${initialLocation?.ruangan ?? ''}-${initialLocation?.posSatpam ?? ''}`}
        reportType={reportType}
        initialLocation={initialLocation}
        onBack={handleReturn}
        onSuccess={handleReturn}
      />
    </Suspense>
  )
}

function StaffRoute({ mode }: { mode: 'admin' | 'satpam' }) {
  const { status, user } = useAuthSession()

  if (status === 'loading') {
    return <div className="min-h-screen bg-[#F8FAFC]" aria-busy="true" />
  }

  if (status === 'unauthenticated') {
    return <UnauthenticatedPage />
  }

  const allowed =
    mode === 'admin'
      ? user.role === 'ADMIN'
      : user.role === 'SATPAM' || user.role === 'ADMIN'

  if (!allowed) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <AdminDashboardPage mode={mode} />
    </Suspense>
  )
}

function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <Toaster
          position="top-center"
          offset={{ top: 12 }}
          options={{
            fill: '#14261B',
            roundness: 16,
            duration: 3500,
            autopilot: { expand: 50, collapse: 2900 },
            styles: {
              title: 'font-semibold',
              description: 'text-slate-200 text-xs leading-relaxed',
              button: 'font-bold',
            },
          }}
        />
        <IdleWarningModal />
        <Routes>
          <Route path="/" element={<DashboardRoute />} />
          <Route path="/dashboard" element={<DashboardRoute />} />
          <Route path="/lapor" element={<LaporRoute />} />
          <Route path="/admin" element={<StaffRoute mode="admin" />} />
          <Route path="/operasional" element={<StaffRoute mode="satpam" />} />
          <Route path="/staff-login" element={<StaffLoginPage />} />
          <Route path="/auth-error" element={<AuthErrorPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
