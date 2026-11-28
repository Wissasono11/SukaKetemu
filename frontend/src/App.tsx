import { useState, useEffect, lazy, Suspense } from 'react'
import { Toaster } from 'sileo'
import BerandaUtama from './pages/BerandaUtama'
import type { InitialReportLocation } from './pages/LaporBarang'
import type { ReportType } from './types/lostFound'

const LaporBarang = lazy(() => import('./pages/LaporBarang'))

function readPageFromUrl(): { page: 'beranda' | 'lapor'; type: ReportType } {
  if (typeof window === 'undefined') return { page: 'beranda', type: 'lost' }
  const params = new URLSearchParams(window.location.search)
  const page = params.get('page') === 'lapor' ? 'lapor' : 'beranda'
  const type: ReportType = params.get('type') === 'found' ? 'found' : 'lost'
  return { page, type }
}

function App() {
  const initialUrlState = readPageFromUrl()
  const [currentPage, setCurrentPage] = useState<'beranda' | 'lapor'>(initialUrlState.page)
  const [reportType, setReportType] = useState<ReportType>(initialUrlState.type)
  const [initialLocation, setInitialLocation] = useState<InitialReportLocation | undefined>(undefined)

  useEffect(() => {
    const handlePopState = () => {
      const next = readPageFromUrl()
      setCurrentPage(next.page)
      setReportType(next.type)
      if (next.page === 'beranda') {
        setInitialLocation(undefined)
      }
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const handleNavigateToLapor = (
    type: ReportType = 'lost',
    location?: InitialReportLocation
  ) => {
    setReportType(type)
    setInitialLocation(location)
    setCurrentPage('lapor')
    const url = new URL(window.location.href)
    url.searchParams.set('page', 'lapor')
    url.searchParams.set('type', type)
    window.history.pushState({}, '', url.toString())
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleBackToBeranda = () => {
    setCurrentPage('beranda')
    setInitialLocation(undefined)
    const url = new URL(window.location.href)
    url.searchParams.delete('page')
    url.searchParams.delete('type')
    window.history.pushState({}, '', url.toString())
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <>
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
      {currentPage === 'lapor' ? (
        <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
          <LaporBarang
            key={`${reportType}-${initialLocation?.ruangan ?? ''}-${initialLocation?.posSatpam ?? ''}`}
            reportType={reportType}
            initialLocation={initialLocation}
            onBack={handleBackToBeranda}
            onSuccess={handleBackToBeranda}
          />
        </Suspense>
      ) : (
        <BerandaUtama onNavigateToLapor={handleNavigateToLapor} />
      )}
    </>
  )
}

export default App
