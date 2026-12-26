import React, { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { sileo } from 'sileo'
import { Search } from 'lucide-react'
import type { AiMatchItem, ClaimTicket, LostFoundItem, PosSatpamInfo } from '../types/lostFound'
import type { InitialReportLocation } from './LaporBarang'
import { DEFAULT_FILTER_CRITERIA } from '../types/lostFound'
import { INITIAL_ITEMS, INITIAL_AI_MATCHES, POS_SATPAM_LIST, INITIAL_CLAIM_TICKETS } from '../data/mockItems'
import { useLostFoundFilter } from '../hooks/useLostFoundFilter'
import { fetchSecurityPosts } from '../services/locationService'
import { fetchMatchesForLostReports, fetchMyReportsFromApi, fetchPublicReports } from '../services/reportService'
import { HomeHeader } from '../components/home/HomeHeader'
import { OfflineStatusBanner } from '../components/common/OfflineStatusBanner'
import { SearchBar } from '../components/home/SearchBar'
import { QuickActions } from '../components/home/QuickActions'
import { DiscoveryBanner } from '../components/home/DiscoveryBanner'
import { CategoryChips } from '../components/home/CategoryChips'
import { ActiveFilterTags } from '../components/home/ActiveFilterTags'
import { ItemCard } from '../components/home/ItemCard'
import { ItemCardSkeleton } from '../components/home/ItemCardSkeleton'
import { ItemDetailModal } from '../components/home/ItemDetailModal'
import { StewardshipCard } from '../components/home/StewardshipCard'
import { BottomNav, type TabId } from '../components/home/BottomNav'
import { DesktopSidebar } from '../components/layout/DesktopSidebar'
import { getClaimTickets, saveClaimTicket, updateClaimTicketStatus } from '../services/userDataService'
import {
  fetchMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService'
import { isNetworkError } from '../services/apiClient'
import type { AppNotification } from '../components/modals/NotificationDrawer'
import { AiMatchSkeleton } from '../components/cocok-ai/AiMatchSkeleton'

const SIDEBAR_STORAGE_KEY = 'sukaketemu:sidebar_collapsed'
const BANNER_DISMISSED_KEY = 'sukaketemu:mobile_discovery_banner_dismissed'
const VALID_TABS: TabId[] = ['beranda', 'eksplor', 'cocok-ai', 'profil']

const findPosIdByName = (posName: string) =>
  POS_SATPAM_LIST.find((p) => p.name === posName || posName.includes(p.name) || p.name.includes(posName))?.id ?? null

function readTabFromUrl(): TabId {
  if (typeof window === 'undefined') return 'beranda'
  const tab = new URLSearchParams(window.location.search).get('tab') as TabId | null
  return tab && VALID_TABS.includes(tab) ? tab : 'beranda'
}

const EksplorPage = lazy(() =>
  import('./EksplorPage').then((m) => ({ default: m.EksplorPage }))
)

const ProfilePage = lazy(() =>
  import('./ProfilePage').then((m) => ({ default: m.ProfilePage }))
)

const CekKlaimModal = lazy(() =>
  import('../components/modals/CekKlaimModal').then((m) => ({ default: m.CekKlaimModal }))
)

const ChallengeResponseModal = lazy(() =>
  import('../components/modals/claim/ChallengeResponseModal').then((m) => ({
    default: m.ChallengeResponseModal,
  }))
)

const FilterModal = lazy(() =>
  import('../components/modals/FilterModal').then((m) => ({ default: m.FilterModal }))
)

const QuickReportSheet = lazy(() =>
  import('../components/modals/QuickReportSheet').then((m) => ({
    default: m.QuickReportSheet,
  }))
)

const NotificationDrawer = lazy(() =>
  import('../components/modals/NotificationDrawer').then((m) => ({
    default: m.NotificationDrawer,
  }))
)

const CocokAiPage = lazy(() =>
  import('./CocokAiPage').then((m) => ({ default: m.CocokAiPage }))
)

const ScanQrModal = lazy(() =>
  import('../components/modals/ScanQrModal').then((m) => ({ default: m.ScanQrModal }))
)

type ActiveModal = 'quickReport' | 'scanQr' | 'cekKlaim' | 'filter' | 'notification' | null

interface BerandaUtamaProps {
  onNavigateToLapor?: (type?: 'lost' | 'found', location?: InitialReportLocation) => void
}

const IS_DEMO_MODE = import.meta.env.VITE_OFFLINE_DEMO === 'true'

export const BerandaUtama: React.FC<BerandaUtamaProps> = ({ onNavigateToLapor }) => {
  const [publicItems, setPublicItems] = useState<LostFoundItem[]>(IS_DEMO_MODE ? INITIAL_ITEMS : [])
  const [isFeedLoading, setIsFeedLoading] = useState<boolean>(!IS_DEMO_MODE)
  const [posList, setPosList] = useState<PosSatpamInfo[]>(POS_SATPAM_LIST)

  const {
    criteria: filterCriteria,
    setCriteria: setFilterCriteria,
    searchQuery,
    setSearchQuery,
    setCategory: handleSelectCategory,
    filteredItems,
    labels: { activeCount, posLabel, dateLabel, custodyLabel },
    isFiltered,
    isLoading,
    resetFilters: handleResetFilters,
    filterByPosName: handleFilterByPosName,
  } = useLostFoundFilter(publicItems, posList)

  const [activeTab, setActiveTab] = useState<TabId>(readTabFromUrl)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
  })
  const [modal, setModal] = useState<ActiveModal>(null)
  const [selectedPosForMap, setSelectedPosForMap] = useState<string | null>(null)
  const [selectedItem, setSelectedItem] = useState<LostFoundItem | null>(null)
  const [challengeItem, setChallengeItem] = useState<LostFoundItem | null>(null)
  const [pendingClaimMatchId, setPendingClaimMatchId] = useState<string | null>(null)
  const [aiMatches, setAiMatches] = useState<AiMatchItem[]>(IS_DEMO_MODE ? INITIAL_AI_MATCHES : [])
  const [showDiscoveryBanner, setShowDiscoveryBanner] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true
    return window.sessionStorage.getItem(BANNER_DISMISSED_KEY) !== 'true'
  })
  const [readNotificationIds, setReadNotificationIds] = useState<Set<string>>(() => new Set())
  const [apiNotifications, setApiNotifications] = useState<AppNotification[] | null>(null)
  const [useDemoNotificationsFallback, setUseDemoNotificationsFallback] = useState<boolean>(false)
  const [claimTickets, setClaimTickets] = useState<ClaimTicket[]>(
    IS_DEMO_MODE ? INITIAL_CLAIM_TICKETS : []
  )
  const notificationButtonRef = useRef<HTMLButtonElement | null>(null)

  const demoNotifications: AppNotification[] = [
    ...aiMatches
      .filter((m) => m.status === 'unresolved')
      .slice(0, 3)
      .map((m): AppNotification => ({
        id: `ai-${m.id}`,
        type: 'aimatch',
        title: `Kecocokan AI ${m.matchScore}%`,
        message: `${m.foundItemTitle} berpotensi cocok dengan laporan "${m.lostItemTitle}".`,
        timeAgo: m.timeAgo,
        isRead: readNotificationIds.has(`ai-${m.id}`),
        actionLabel: 'Tinjau di Radar AI',
        actionTarget: 'aimatch',
      })),
    ...claimTickets
      .filter((t) => t.status === 'ready_for_pickup' || t.status === 'waiting_review')
      .slice(0, 3)
      .map((t): AppNotification => ({
        id: `clm-${t.id}`,
        type: 'claim',
        title: t.status === 'ready_for_pickup' ? 'Tiket Siap Diambil' : 'Klaim Menunggu Verifikasi',
        message: `${t.itemTitle} • ${t.posLocation}`,
        timeAgo: t.statusLabel,
        isRead: readNotificationIds.has(`clm-${t.id}`),
        actionLabel: 'Lihat Tiket',
        actionTarget: 'claim',
      })),
  ]

  const notifications: AppNotification[] =
    apiNotifications !== null
      ? apiNotifications
      : useDemoNotificationsFallback
        ? demoNotifications
        : []

  useEffect(() => {
    const handlePopState = () => {
      setActiveTab(readTabFromUrl())
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const handleTabChange = (tab: TabId) => {
    setActiveTab(tab)
    const url = new URL(window.location.href)
    if (tab === 'beranda') {
      url.searchParams.delete('tab')
    } else {
      url.searchParams.set('tab', tab)
    }
    window.history.pushState({}, '', url.toString())
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next))
      return next
    })
  }

  const handleDismissBanner = () => {
    setShowDiscoveryBanner(false)
    window.sessionStorage.setItem(BANNER_DISMISSED_KEY, 'true')
  }

  useEffect(() => {
    let active = true
    void fetchPublicReports()
      .then((loaded) => {
        if (!active) return
        setPublicItems(loaded)
        const sharedItemId = new URLSearchParams(window.location.search).get('item')
        if (sharedItemId) {
          const matched = loaded.find((it) => it.id === sharedItemId)
          if (matched) setSelectedItem(matched)
        }
      })
      .finally(() => {
        if (active) setIsFeedLoading(false)
      })
    void fetchSecurityPosts().then((loaded) => {
      if (active && loaded.length > 0) setPosList(loaded)
    })
    void getClaimTickets()
      .then((loaded) => {
        if (active) setClaimTickets(loaded)
      })
      .catch(() => {
        // Offline / API error: keep current tickets state
      })
    void fetchMyReportsFromApi()
      .then((reports) => fetchMatchesForLostReports(reports.filter((r) => r.type === 'lost' && r.status !== 'selesai')))
      .then((loadedMatches) => {
        if (active) setAiMatches(loadedMatches)
      })
      .catch(() => {
        // Offline / backend unmounted: retain fallback matches
      })
    void fetchMyNotifications(true)
      .then((loaded) => {
        if (!active) return
        setApiNotifications(loaded.notifications)
        setUseDemoNotificationsFallback(false)
      })
      .catch((err) => {
        if (!active) return
        const isOffline =
          (typeof navigator !== 'undefined' && !navigator.onLine) || isNetworkError(err)
        if (IS_DEMO_MODE && isOffline) {
          setUseDemoNotificationsFallback(true)
        }
      })
    return () => {
      active = false
    }
  }, [])

  // Quick action dispatcher map
  const actionHandlers: Record<string, () => void> = {
    'Lapor Barang Hilang': () => onNavigateToLapor?.('lost'),
    'Lapor Barang Temuan': () => onNavigateToLapor?.('found'),
    'Scan QR Pos Satpam': () => setModal('scanQr'),
    'Cek Status Klaim': () => setModal('cekKlaim'),
  }

  const handleRequestAiMatchClaim = (match: AiMatchItem) => {
    const existingItem = publicItems.find((it) => it.id === match.foundItemId)
    const targetItem: LostFoundItem = existingItem ?? {
      id: match.foundItemId,
      title: match.foundItemTitle,
      category: match.foundItemCategory,
      categoryLabel: match.foundItemCategoryLabel,
      imageUrl: match.foundItemImageUrl,
      imageAlt: match.foundItemTitle,
      custody: match.custody,
      locationDetail:
        match.custody === 'pos_satpam'
          ? `${match.custodyPos || 'Pos Satpam Kampus'} • ${match.foundLocation}`
          : `Dibawa Penemu • ${match.foundLocation}`,
      isPrivacySensitive: match.isPrivacySensitive,
    }
    setPendingClaimMatchId(match.id)
    setChallengeItem(targetItem)
  }

  const unresolvedAiMatchCount = aiMatches.filter((m) => m.status === 'unresolved').length
  const unreadNotificationCount = notifications.filter((n) => !n.isRead).length

  const handleTicketsChange = (updated: ClaimTicket[]) => {
    setClaimTickets(updated)
    updated.forEach((t) => void updateClaimTicketStatus(t.id, t.status, t.statusLabel))
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#14261B] font-['Plus_Jakarta_Sans',sans-serif] flex flex-col lg:flex-row">
      <DesktopSidebar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onPlusClick={() => setModal('quickReport')}
        aiMatchCount={unresolvedAiMatchCount}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
      />

      <div className="flex-1 min-w-0 flex flex-col items-center lg:items-stretch">
        <div className="w-full max-w-md sm:max-w-3xl lg:max-w-none bg-[#F8FAFC] min-h-screen flex flex-col relative shadow-[0_0_50px_rgba(0,0,0,0.06)] lg:shadow-none">
          <HomeHeader
            activeTab={activeTab}
            onNotificationClick={() =>
              setModal((prev) => (prev === 'notification' ? null : 'notification'))
            }
            isNotificationOpen={modal === 'notification'}
            notificationButtonRef={notificationButtonRef}
            hasUnread={unreadNotificationCount > 0}
            unreadCount={unreadNotificationCount}
          />
          <OfflineStatusBanner />

          {activeTab === 'beranda' && (
            <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 lg:pt-6 pb-28 lg:pb-10 flex flex-col gap-4 lg:gap-5">
              {/* Row 1: SearchBar berdiri sendiri */}
              <SearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                onFilterClick={() => setModal('filter')}
                activeFilterCount={activeCount}
              />

              {/* Row 2: QuickActions (Desktop full width, Mobile diikuti DiscoveryBanner yang bisa ditutup) */}
              <div className="flex flex-col gap-4">
                <QuickActions onActionClick={(title) => actionHandlers[title]?.()} />

                {showDiscoveryBanner && (
                  <div className="lg:hidden">
                    <DiscoveryBanner onDismiss={handleDismissBanner} />
                  </div>
                )}
              </div>

              <CategoryChips
                selectedCategory={filterCriteria.category}
                onSelectCategory={handleSelectCategory}
                totalCount={filteredItems.length}
                items={publicItems}
              />

              {/* Grid Barang Temuan */}
              <section className="w-full flex flex-col gap-3">
                <div className="flex items-center justify-between px-0.5">
                  <h3 className="text-sm lg:text-base font-bold text-[#14261B]">
                    {isFiltered ? `Hasil Temuan (${filteredItems.length})` : 'Barang Temuan Terbaru'}
                  </h3>
                  {isFiltered ? (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="min-h-[44px] px-2 inline-flex items-center rounded-lg text-xs font-bold text-[#155E38] hover:text-[#0F4A2C] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
                    >
                      Reset Filter
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-[#44574B]">
                      Menampilkan {filteredItems.length} barang
                    </span>
                  )}
                </div>

                {/* Pill Tags Filter Tersembunyi */}
                <ActiveFilterTags
                  searchQuery={searchQuery}
                  posLabel={posLabel}
                  custodyLabel={custodyLabel}
                  dateLabel={dateLabel}
                  onClearQuery={() => setSearchQuery('')}
                  onClearPos={() => setFilterCriteria((p) => ({ ...p, posId: 'all' }))}
                  onClearCustody={() => setFilterCriteria((p) => ({ ...p, custody: 'all' }))}
                  onClearDate={() => setFilterCriteria((p) => ({ ...p, dateRange: 'all' }))}
                />

                {isLoading || isFeedLoading ? (
                  <div
                    className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4"
                    aria-busy="true"
                    aria-label="Memuat daftar barang temuan"
                  >
                    <ItemCardSkeleton count={4} />
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="w-full py-12 flex flex-col items-center justify-center text-center bg-white rounded-2xl border border-dashed border-slate-200 p-6">
                    <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 mb-3">
                      <Search className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold text-[#14261B]">Tidak ada barang ditemukan</p>
                    <p className="text-xs text-[#44574B] mt-1 max-w-xs">
                      Coba kata kunci lain atau reset filter untuk melihat daftar lengkap.
                    </p>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="mt-4 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#155E38] text-white text-xs font-semibold hover:bg-[#0F4A2C] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2"
                    >
                      Reset Filter
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                    {filteredItems.map((item, idx) => (
                      <ItemCard
                        key={item.id}
                        item={item}
                        priority={idx < 4}
                        onClick={() => setSelectedItem(item)}
                      />
                    ))}
                  </div>
                )}
              </section>

              <StewardshipCard />
            </main>
          )}

          {activeTab === 'eksplor' && (
            <Suspense fallback={<main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 lg:pt-6 pb-28 lg:pb-10" />}>
              <EksplorPage
                initialSelectedPosId={selectedPosForMap}
                onNavigateToPos={(posName) => {
                  handleFilterByPosName(posName)
                  handleTabChange('beranda')
                }}
                onScanQr={() => setModal('scanQr')}
              />
            </Suspense>
          )}

          {activeTab === 'cocok-ai' && (
            <Suspense
              fallback={
                <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 lg:pt-6 pb-28 lg:pb-10">
                  <AiMatchSkeleton showHeader showTabs />
                </main>
              }
            >
              <CocokAiPage
                matches={aiMatches}
                onRejectMatch={(matchId) =>
                  setAiMatches((prev) =>
                    prev.map((m) => (m.id === matchId ? { ...m, status: 'rejected' as const } : m))
                  )
                }
                onUndoRejectMatch={(matchId) =>
                  setAiMatches((prev) =>
                    prev.map((m) => (m.id === matchId ? { ...m, status: 'unresolved' as const } : m))
                  )
                }
                onRequestClaim={handleRequestAiMatchClaim}
                onNavigateToLapor={onNavigateToLapor}
                onBrowseBeranda={() => handleTabChange('beranda')}
              />
            </Suspense>
          )}

          {activeTab === 'profil' && (
            <Suspense fallback={<main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 lg:pt-6 pb-28 lg:pb-10" />}>
              <ProfilePage
                onNavigateToLapor={onNavigateToLapor}
                onOpenAiMatch={() => handleTabChange('cocok-ai')}
                onNavigateToPos={(posName) => {
                  const matched =
                    posList.find(
                      (p) => p.name === posName || posName.includes(p.name) || p.name.includes(posName)
                    )?.id ?? findPosIdByName(posName)
                  setSelectedPosForMap(matched)
                  handleTabChange('eksplor')
                }}
              />
            </Suspense>
          )}

          <BottomNav
            activeTab={activeTab}
            onTabChange={handleTabChange}
            onPlusClick={() => setModal('quickReport')}
            aiMatchCount={unresolvedAiMatchCount}
          />

        {/* Modal Detail Barang Temuan (non-lazy) */}
        <ItemDetailModal
          key={selectedItem?.id ?? 'none'}
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onRequestChallengeClaim={(item) => {
            setSelectedItem(null)
            setPendingClaimMatchId(null)
            setChallengeItem(item)
          }}
        />

        <Suspense fallback={null}>
          {modal === 'quickReport' && (
            <QuickReportSheet
              isOpen={true}
              onClose={() => setModal(null)}
              onSelectType={(type) => onNavigateToLapor?.(type)}
            />
          )}

          {modal === 'notification' && (
            <NotificationDrawer
              isOpen={true}
              onClose={() => setModal(null)}
              anchorRef={notificationButtonRef}
              notifications={notifications}
              onMarkAllAsRead={() => {
                if (apiNotifications !== null) {
                  setApiNotifications((prev) =>
                    prev ? prev.map((n) => ({ ...n, isRead: true })) : prev
                  )
                  void markAllNotificationsRead().catch(() => {})
                } else {
                  setReadNotificationIds(new Set(notifications.map((n) => n.id)))
                }
              }}
              onSelectNotification={(item) => {
                if (apiNotifications !== null) {
                  if (!item.isRead) {
                    setApiNotifications((prev) =>
                      prev
                        ? prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
                        : prev
                    )
                    void markNotificationRead(item.id).catch(() => {})
                  }
                } else {
                  setReadNotificationIds((prev) => new Set(prev).add(item.id))
                }
                if (item.actionTarget === 'aimatch') {
                  setModal(null)
                  handleTabChange('cocok-ai')
                } else {
                  setModal(item.actionTarget === 'claim' ? 'cekKlaim' : null)
                }
              }}
            />
          )}

          {challengeItem && (
            <ChallengeResponseModal
              isOpen={true}
              item={challengeItem}
              onClose={() => {
                setChallengeItem(null)
                setPendingClaimMatchId(null)
              }}
              onSuccess={async (newTicket) => {
                await saveClaimTicket(newTicket)
                setClaimTickets((prev) => [newTicket, ...prev])
                if (pendingClaimMatchId) {
                  setAiMatches((prev) =>
                    prev.map((m) =>
                      m.id === pendingClaimMatchId ? { ...m, status: 'claimed' as const } : m
                    )
                  )
                  setPendingClaimMatchId(null)
                }
                setModal('cekKlaim')
                sileo.success({
                  title: 'Tiket klaim diterbitkan',
                  description: `Kode #${newTicket.ticketNumber} siap ditunjukkan di Pos Satpam.`,
                })
              }}
            />
          )}

          {modal === 'scanQr' && (
            <ScanQrModal
              isOpen={true}
              onClose={() => setModal(null)}
              onTitipBarang={(posName) =>
                onNavigateToLapor?.('found', { posSatpam: posName })
              }
              onFilterByPos={handleFilterByPosName}
            />
          )}

          {modal === 'cekKlaim' && (
            <CekKlaimModal
              isOpen={true}
              onClose={() => setModal(null)}
              onNavigateToPos={(posName) => {
                const matched =
                  posList.find(
                    (p) => p.name === posName || posName.includes(p.name) || p.name.includes(posName)
                  )?.id ?? findPosIdByName(posName)
                setSelectedPosForMap(matched)
                handleTabChange('eksplor')
                setModal(null)
              }}
              tickets={claimTickets}
              onTicketsChange={handleTicketsChange}
            />
          )}

          {modal === 'filter' && (
            <FilterModal
              isOpen={true}
              onClose={() => setModal(null)}
              currentCriteria={filterCriteria}
              onApply={(newCriteria) => setFilterCriteria(newCriteria)}
              onReset={() => setFilterCriteria(DEFAULT_FILTER_CRITERIA)}
              searchQuery={searchQuery}
              items={publicItems}
              posList={posList}
            />
          )}
        </Suspense>
        </div>
      </div>
    </div>
  )
}

export default BerandaUtama
