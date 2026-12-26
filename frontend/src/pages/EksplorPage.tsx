import React, { useState, useEffect, lazy, Suspense } from 'react'
import { Phone, Building2, Shield, Info } from 'lucide-react'
import { POS_SATPAM_LIST, INITIAL_ITEMS } from '../data/mockItems'
import { fetchSecurityPosts } from '../services/locationService'
import { fetchPublicReports } from '../services/reportService'
import type { LostFoundItem, PosSatpamInfo } from '../types/lostFound'
import { PosSatpamCard } from '../components/eksplor/PosSatpamCard'
import { PosSatpamCardSkeleton } from '../components/eksplor/PosSatpamCardSkeleton'
import { SopGuideCard } from '../components/eksplor/SopGuideCard'
import { MapSkeleton } from '../components/eksplor/MapSkeleton'

const CampusMapTeaser = lazy(() => import('../components/eksplor/CampusMapTeaser'))

interface EksplorPageProps {
  initialSelectedPosId?: string | null
  onNavigateToPos: (posName: string) => void
  onScanQr: () => void
}

export const EksplorPage: React.FC<EksplorPageProps> = ({
  initialSelectedPosId,
  onNavigateToPos,
  onScanQr,
}) => {
  const [posOverride, setPosOverride] = useState<{
    base: string | null | undefined
    posId: string
  } | null>(null)
  const selectedPosId =
    posOverride && posOverride.base === initialSelectedPosId
      ? posOverride.posId
      : initialSelectedPosId || null
  const [isLoading, setIsLoading] = useState(true)
  const [posList, setPosList] = useState<PosSatpamInfo[]>(POS_SATPAM_LIST)
  const [items, setItems] = useState<LostFoundItem[]>(INITIAL_ITEMS)

  useEffect(() => {
    let active = true
    Promise.all([fetchSecurityPosts(), fetchPublicReports()])
      .then(([loadedPosts, loadedItems]) => {
        if (!active) return
        if (loadedPosts.length > 0) setPosList(loadedPosts)
        if (loadedItems.length > 0) setItems(loadedItems)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (initialSelectedPosId) {
      const timer = setTimeout(() => {
        const el = document.getElementById(`pos-card-${initialSelectedPosId}`)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
        }
      }, 400)
      return () => clearTimeout(timer)
    }
  }, [initialSelectedPosId])

  const handleSelectPosFromMap = (posId: string) => {
    setPosOverride({ base: initialSelectedPosId, posId })
  }

  // Calculate items held at pos satpam
  const getStoredItemsForPos = (posId: string) => {
    return items.filter((item) => item.posId === posId)
  }

  const totalHeldItems = posList.reduce(
    (sum, pos) => sum + getStoredItemsForPos(pos.id).length,
    0
  )

  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 lg:pt-6 pb-28 lg:pb-10 flex flex-col gap-4 lg:gap-5 text-left">
      {/* Header Info: Mobile menampilkan judul lengkap, Desktop cukup bar status & Hotline */}
      <header className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 lg:hidden">
            <Building2 className="w-4 h-4 text-[#155E38]" />
            <h2 className="text-base font-extrabold text-[#14261B]">
              Sentra Pos Keamanan Kampus
            </h2>
          </div>

          <span className="hidden lg:inline-flex items-center gap-2 text-xs font-semibold text-[#44574B]">
            <Shield className="w-4 h-4 text-[#155E38]" aria-hidden="true" />
            <span>
              {posList.length} Pos Jaga Aktif &bull; Total {totalHeldItems} barang diamankan
            </span>
          </span>

          <a
            href="tel:+62274512474"
            className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold text-[#155E38] bg-[#E4F1E8] px-3.5 py-2 rounded-full hover:bg-[#D4E8DC] transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
          >
            <Phone className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
            <span>Hotline Satpam</span>
          </a>
        </div>
        <p className="text-xs text-[#44574B] lg:hidden">
          Titik penitipan resmi dan serah terima barang temuan di lingkungan kampus UIN Sunan Kalijaga
        </p>
      </header>

      {/* Split View Desktop: Peta Sticky di Kiri + Daftar Pos di Kanan */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
        <div className="lg:col-span-7 lg:sticky lg:top-24">
          <Suspense
            fallback={
              <div className="w-full aspect-[16/11] sm:aspect-[16/9] lg:aspect-auto lg:h-[460px] rounded-2xl bg-white border border-slate-200 relative overflow-hidden">
                <MapSkeleton />
              </div>
            }
          >
            <CampusMapTeaser
              selectedPosId={selectedPosId}
              onSelectPos={handleSelectPosFromMap}
              posList={posList}
              items={items}
            />
          </Suspense>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Checkpoint Cards List */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-[#14261B] flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
                Daftar Pos Jaga Aktif ({posList.length})
              </h2>
              <span className="text-xs text-slate-500 font-medium">
                Total {totalHeldItems} barang diamankan
              </span>
            </div>

            <div className="flex flex-col gap-3.5">
              {isLoading ? (
                <PosSatpamCardSkeleton count={3} />
              ) : posList.length === 0 ? (
                <div className="p-6 rounded-2xl bg-white border border-slate-200 text-center flex flex-col items-center gap-2">
                  <p className="text-xs font-bold text-[#14261B]">Belum Ada Pos Jaga Terdaftar</p>
                  <p className="text-xs text-[#44574B]">
                    Daftar pos satpam kampus belum tersedia saat ini. Hubungi hotline keamanan jika mendesak.
                  </p>
                </div>
              ) : (
                posList.map((pos) => {
                  const stored = getStoredItemsForPos(pos.id)
                  return (
                    <PosSatpamCard
                      key={pos.id}
                      pos={pos}
                      storedItems={stored}
                      isSelected={selectedPosId === pos.id}
                      onFilterByPos={() => onNavigateToPos(pos.name)}
                      onScanQr={onScanQr}
                    />
                  )
                })
              )}
            </div>
          </section>

          {/* Handover Guidelines */}
          <SopGuideCard />

          {/* Institutional Security Notice */}
          <aside
            aria-label="Ketentuan Penitipan Barang Kampus"
            className="p-3.5 rounded-2xl bg-slate-100/90 border border-slate-200 flex items-start gap-2.5 text-slate-700"
          >
            <Info className="w-4 h-4 text-slate-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed">
              <strong>Ketentuan Pengamanan:</strong> Barang temuan tanpa konfirmasi pemilik disimpan maksimal 30 hari kalender di Pos Satpam sebelum diserahkan ke Subbagian Layanan Akademik &amp; Kemahasiswaan UIN Sunan Kalijaga.
            </p>
          </aside>
        </div>
      </div>
    </main>
  )
}
export default EksplorPage
