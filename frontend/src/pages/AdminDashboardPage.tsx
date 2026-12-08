import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { sileo } from 'sileo'
import { BarChart3, Compass, LogOut, MapPin, MoreVertical, Plus, QrCode, RefreshCw, Users } from 'lucide-react'
import { useAuthSession } from '../hooks/useAuthSession'
import { SukaKetemuLogo } from '../components/common/SukaKetemuLogo'
import { DesktopSidebar, type SidebarNavItem } from '../components/layout/DesktopSidebar'
import {
  fetchHotspotsAnalytics,
  fetchPendingVectorCount,
  retryPendingVectors,
  type HotspotAnalyticsData,
} from '../services/adminService'
import {
  fetchLocationsHierarchyTree,
  type HierarchyBuilding,
} from '../services/locationService'
import { HotspotsPanel } from '../components/admin/HotspotsPanel'
import { LocationsManagerPanel } from '../components/admin/LocationsManagerPanel'
import { HandoverScannerCard } from '../components/admin/HandoverScannerCard'
import { PosQueuePanel } from '../components/admin/PosQueuePanel'
import { StaffManagerPanel } from '../components/admin/StaffManagerPanel'

const SIDEBAR_STORAGE_KEY = 'sukaketemu:sidebar_collapsed'

type AdminTab = 'hotspots' | 'locations' | 'operations' | 'staff'

interface AdminDashboardPageProps {
  mode?: 'admin' | 'satpam'
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  mode = 'admin',
}) => {
  const navigate = useNavigate()
  const { user, authSource, logoutLocal } = useAuthSession()
  const isAdminMode = mode === 'admin' && user.role === 'ADMIN'

  const [activeTab, setActiveTab] = useState<AdminTab>(
    isAdminMode ? 'hotspots' : 'operations'
  )
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
  })

  const [hotspots, setHotspots] = useState<HotspotAnalyticsData | null>(null)
  const [hotspotsError, setHotspotsError] = useState<string | null>(null)
  const [isLoadingHotspots, setIsLoadingHotspots] = useState(true)

  const [buildings, setBuildings] = useState<HierarchyBuilding[]>([])
  const [isLoadingLocations, setIsLoadingLocations] = useState(isAdminMode)

  const [pendingVectors, setPendingVectors] = useState<number | null>(null)
  const [isRetryingVectors, setIsRetryingVectors] = useState(false)
  const [lastRetryMessage, setLastRetryMessage] = useState<string | null>(null)
  const [queueRefreshKey, setQueueRefreshKey] = useState(0)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next))
      }
      return next
    })
  }

  const loadHotspots = useCallback(async () => {
    setIsLoadingHotspots(true)
    setHotspotsError(null)
    try {
      const data = await fetchHotspotsAnalytics()
      setHotspots(data)
    } catch (err) {
      setHotspotsError(
        err instanceof Error ? err.message : 'Gagal memuat analitik lokasi.'
      )
    } finally {
      setIsLoadingHotspots(false)
    }
  }, [])

  const loadLocations = useCallback(async () => {
    setIsLoadingLocations(true)
    try {
      const data = await fetchLocationsHierarchyTree()
      setBuildings(data)
    } catch (err) {
      sileo.error({
        title: 'Gagal memuat master lokasi',
        description: err instanceof Error ? err.message : 'Coba lagi nanti.',
      })
    } finally {
      setIsLoadingLocations(false)
    }
  }, [])

  const loadPendingCount = useCallback(async () => {
    if (!isAdminMode) return
    try {
      const count = await fetchPendingVectorCount()
      setPendingVectors(count)
    } catch {
      setPendingVectors(null)
    }
  }, [isAdminMode])

  useEffect(() => {
    let active = true
    fetchHotspotsAnalytics()
      .then((data) => {
        if (!active) return
        setHotspots(data)
        setHotspotsError(null)
      })
      .catch((err) => {
        if (!active) return
        setHotspotsError(
          err instanceof Error ? err.message : 'Gagal memuat analitik lokasi.'
        )
      })
      .finally(() => {
        if (active) setIsLoadingHotspots(false)
      })

    if (isAdminMode) {
      fetchLocationsHierarchyTree()
        .then((data) => {
          if (active) setBuildings(data)
        })
        .catch((err) => {
          if (!active) return
          sileo.error({
            title: 'Gagal memuat master lokasi',
            description: err instanceof Error ? err.message : 'Coba lagi nanti.',
          })
        })
        .finally(() => {
          if (active) setIsLoadingLocations(false)
        })

      fetchPendingVectorCount()
        .then((count) => {
          if (active) setPendingVectors(count)
        })
        .catch(() => {
          if (active) setPendingVectors(null)
        })
    }

    return () => {
      active = false
    }
  }, [isAdminMode])

  const handleRefreshAll = () => {
    void loadHotspots()
    setQueueRefreshKey((k) => k + 1)
    if (isAdminMode) {
      void loadLocations()
      void loadPendingCount()
    }
  }

  const handleRetryVectors = async () => {
    setIsRetryingVectors(true)
    try {
      const res = await retryPendingVectors()
      setLastRetryMessage(res.message)
      sileo.success({ title: 'Pemulihan vector selesai', description: res.message })
      await loadPendingCount()
    } catch (err) {
      sileo.error({
        title: 'Gagal memproses ulang vector',
        description: err instanceof Error ? err.message : 'Periksa koneksi layanan AI.',
      })
    } finally {
      setIsRetryingVectors(false)
    }
  }

  const navItems: SidebarNavItem<AdminTab>[] = isAdminMode
    ? [
        { id: 'hotspots', label: 'Analitik & Hotspot', icon: BarChart3 },
        { id: 'locations', label: 'Master Lokasi & QR', icon: MapPin },
        { id: 'operations', label: 'Operasional & AI', icon: QrCode },
        { id: 'staff', label: 'Akun Petugas', icon: Users },
      ]
    : [
        { id: 'operations', label: 'Serah Terima Pos', icon: QrCode },
        { id: 'hotspots', label: 'Sebaran Hotspot', icon: BarChart3 },
      ]

  const currentTabTitle =
    navItems.find((t) => t.id === activeTab)?.label ?? 'Dasbor Operasional'

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#14261B] font-['Plus_Jakarta_Sans',sans-serif] flex flex-col lg:flex-row">
      <DesktopSidebar<AdminTab>
        activeTab={activeTab}
        onTabChange={setActiveTab}
        showPrimaryCta={!isAdminMode}
        onPlusClick={() => navigate('/lapor?type=found&returnTo=/operasional')}
        primaryActionLabel="Catat Temuan Pos"
        primaryActionIcon={Plus}
        secondaryAction={{
          label: 'Lihat Katalog',
          icon: Compass,
          onClick: () => navigate('/dashboard'),
        }}
        navItems={navItems}
        showStaffShortcut={false}
        subtitle={isAdminMode ? 'Panel Admin' : 'Operasional Pos'}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-nowrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <div className="lg:hidden shrink-0">
                <SukaKetemuLogo className="w-9 h-7" decorative />
              </div>
              <div className="min-w-0 text-left">
                <h1 className="text-base sm:text-lg font-bold text-[#14261B] truncate">
                  {currentTabTitle}
                </h1>
                <p className="text-xs text-[#44574B] truncate">
                  {isAdminMode ? 'Administrator Sistem' : 'Petugas Pos Satpam'} · {user.name}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleRefreshAll}
                aria-label="Muat Ulang Data"
                className="min-h-[44px] min-w-[44px] px-2.5 lg:px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#14261B] inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden lg:inline">Muat Ulang</span>
              </button>

              <div className="relative lg:hidden">
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen((prev) => !prev)}
                  aria-expanded={isMobileMenuOpen}
                  aria-haspopup="menu"
                  aria-label="Menu lainnya"
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#14261B] inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
                >
                  <MoreVertical className="w-4 h-4" aria-hidden="true" />
                </button>

                {isMobileMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      aria-hidden="true"
                      onClick={() => setIsMobileMenuOpen(false)}
                    />
                    <div
                      role="menu"
                      className="absolute right-0 mt-1.5 w-44 rounded-xl border border-slate-200 bg-white shadow-lg p-1.5 z-40 flex flex-col gap-1"
                    >
                      <Link
                        role="menuitem"
                        to="/dashboard"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="min-h-[44px] px-3 py-2 rounded-lg hover:bg-slate-50 text-xs font-semibold text-[#14261B] inline-flex items-center gap-2"
                      >
                        <Compass className="w-4 h-4 text-[#155E38]" aria-hidden="true" />
                        <span>Lihat Katalog</span>
                      </Link>
                      {authSource === 'local' && (
                        <button
                          role="menuitem"
                          type="button"
                          onClick={() => {
                            setIsMobileMenuOpen(false)
                            void logoutLocal()
                          }}
                          className="min-h-[44px] px-3 py-2 rounded-lg hover:bg-red-50 text-xs font-bold text-[#B3261E] inline-flex items-center gap-2 text-left w-full"
                        >
                          <LogOut className="w-4 h-4" aria-hidden="true" />
                          <span>Keluar</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-8">
          {activeTab === 'hotspots' && (
            <HotspotsPanel
              data={hotspots}
              isLoading={isLoadingHotspots}
              error={hotspotsError}
              onRetry={() => void loadHotspots()}
              isAdminMode={isAdminMode}
              pendingVectorCount={pendingVectors}
              totalBuildings={buildings.length}
              totalSecurityPosts={buildings.reduce(
                (acc, b) =>
                  acc +
                  b.floors.reduce(
                    (fAcc, f) => fAcc + f.rooms.filter((r) => r.isSecurity).length,
                    0
                  ),
                0
              )}
              onOpenOperations={() => setActiveTab('operations')}
              onOpenLocations={isAdminMode ? () => setActiveTab('locations') : undefined}
            />
          )}

          {activeTab === 'locations' && isAdminMode && (
            <LocationsManagerPanel
              buildings={buildings}
              isLoading={isLoadingLocations}
              onRefresh={loadLocations}
            />
          )}

          {activeTab === 'operations' && (
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-5 lg:sticky lg:top-24">
                  <HandoverScannerCard
                    onVerified={() => {
                      void loadHotspots()
                      setQueueRefreshKey((k) => k + 1)
                    }}
                  />
                </div>
                <div className="lg:col-span-7">
                  <PosQueuePanel
                    refreshKey={queueRefreshKey}
                    onQueueChanged={() => void loadHotspots()}
                  />
                </div>
              </div>

              {isAdminMode && (
                <section
                  aria-labelledby="ai-recovery-title"
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left"
                >
                  <div className="flex flex-col gap-1">
                    <h2 id="ai-recovery-title" className="text-sm font-bold text-[#14261B]">
                      Pemulihan Indeks Vector AI (PENDING_VECTOR)
                    </h2>
                    <p className="text-xs text-[#44574B]">
                      {pendingVectors === null
                        ? 'Memproses ulang hingga 10 laporan yang belum terindeks oleh layanan AI.'
                        : `Saat ini terdeteksi ${pendingVectors} laporan berstatus PENDING_VECTOR (maksimal 10 per proses).`}
                    </p>
                    {lastRetryMessage && (
                      <p className="text-xs font-semibold text-[#155E38] mt-1">
                        {lastRetryMessage}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isRetryingVectors}
                    onClick={handleRetryVectors}
                    className="self-start sm:self-auto min-h-[44px] px-4 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold whitespace-nowrap disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2"
                  >
                    {isRetryingVectors ? 'Memproses...' : 'Proses Ulang Vector AI'}
                  </button>
                </section>
              )}
            </div>
          )}

          {activeTab === 'staff' && isAdminMode && (
            <StaffManagerPanel currentUserId={user.id} />
          )}
        </main>
      </div>

      {/* Bottom Navbar Mobile (mengikuti pola BottomNav dashboard user) */}
      <div className="fixed bottom-0 inset-x-0 z-40 pb-safe lg:hidden">
        <div className="max-w-md sm:max-w-lg mx-auto bg-white border-t border-slate-200">
          <nav
            aria-label="Navigasi Bawah Staff"
            className="flex items-center justify-around px-2 py-1"
          >
            {navItems.map((tab, idx) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              const shortLabel =
                tab.id === 'hotspots'
                  ? 'Hotspot'
                  : tab.id === 'locations'
                    ? 'Lokasi & QR'
                    : tab.id === 'staff'
                      ? 'Petugas'
                      : isAdminMode
                        ? 'Operasional'
                        : 'Serah Terima'

              return (
                <React.Fragment key={tab.id}>
                  {!isAdminMode && idx === 1 && (
                    <button
                      type="button"
                      aria-label="Catat Temuan Pos"
                      onClick={() => navigate('/lapor?type=found&returnTo=/operasional')}
                      className="w-11 h-11 rounded-xl bg-[#155E38] text-white flex items-center justify-center hover:bg-[#0F4A2C] active:scale-95 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2"
                    >
                      <Plus className="w-5 h-5 text-white stroke-[2.5]" aria-hidden="true" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative flex flex-col items-center justify-center min-w-[72px] min-h-[44px] px-2 py-1.5 rounded-lg gap-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                      isActive
                        ? 'text-[#155E38] font-bold'
                        : 'text-[#44574B] hover:text-[#14261B] font-medium'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full bg-[#155E38]"
                      />
                    )}
                    <Icon className="w-5 h-5" aria-hidden="true" />
                    <span className="text-[11px] leading-none">{shortLabel}</span>
                  </button>
                </React.Fragment>
              )
            })}
          </nav>
        </div>
      </div>
    </div>
  )
}

export default AdminDashboardPage
