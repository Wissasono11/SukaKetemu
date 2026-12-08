import React from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  MapPin,
  PackageSearch,
  QrCode,
  ShieldCheck,
  Database,
} from 'lucide-react'
import type { HotspotAnalyticsData } from '../../services/adminService'

interface HotspotsPanelProps {
  data: HotspotAnalyticsData | null
  isLoading: boolean
  error: string | null
  onRetry: () => void
  isAdminMode?: boolean
  pendingVectorCount?: number | null
  totalBuildings?: number
  totalSecurityPosts?: number
  onOpenOperations?: () => void
  onOpenLocations?: () => void
}

const CATEGORY_LABELS: Record<string, string> = {
  ELEKTRONIK: 'Elektronik',
  DOKUMEN_KTM: 'Dokumen / KTM',
  TAS_DOMPET: 'Tas / Dompet',
  AKSESORIS_PRIBADI: 'Aksesoris Pribadi',
  BOTOL_MINUM: 'Botol Minum',
  PERLENGKAPAN_IBADAH: 'Perlengkapan Ibadah',
  LAINNYA: 'Lainnya',
}

function getCount(rows: { count: number }[], match: (row: { count: number }) => boolean): number {
  return rows.find(match)?.count ?? 0
}

export const HotspotsPanel: React.FC<HotspotsPanelProps> = ({
  data,
  isLoading,
  error,
  onRetry,
  isAdminMode = false,
  pendingVectorCount = null,
  totalBuildings = 0,
  totalSecurityPosts = 0,
  onOpenOperations,
  onOpenLocations,
}) => {
  if (isLoading) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-24 rounded-2xl border border-slate-200 bg-white p-4"
            />
          ))}
        </div>
        <div className="h-64 rounded-2xl border border-slate-200 bg-white" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <section
        role="alert"
        className="rounded-2xl border border-red-200 bg-white p-5 flex flex-col gap-3 text-left"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-[#B3261E] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <h2 className="text-sm font-bold text-[#14261B]">Analitik Gagal Dimuat</h2>
            <p className="text-xs text-[#44574B]">{error || 'Data analitik tidak tersedia.'}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="self-start min-h-[44px] px-4 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
        >
          Muat Ulang Analitik
        </button>
      </section>
    )
  }

  const lostTotal = getCount(
    data.summary.byType as { type: string; count: number }[],
    (r) => (r as { type: string; count: number }).type === 'LOST'
  )
  const foundTotal = getCount(
    data.summary.byType as { type: string; count: number }[],
    (r) => (r as { type: string; count: number }).type === 'FOUND'
  )
  const completedTotal = getCount(
    data.summary.byStatus as { status: string; count: number }[],
    (r) => (r as { status: string; count: number }).status === 'SELESAI'
  )
  const inPosTotal = getCount(
    data.summary.byCustody as { custodyStatus: string | null; count: number }[],
    (r) => (r as { custodyStatus: string | null; count: number }).custodyStatus === 'DITITIPKAN_POS'
  )

  const categories = [...data.summary.byCategory].sort((a, b) => b.count - a.count)
  const maxCategoryCount = categories[0]?.count ?? 1

  const totalAll = lostTotal + foundTotal
  const resolvedPct = totalAll > 0 ? Math.round((completedTotal / totalAll) * 100) : 0

  const metrics = [
    {
      label: 'Barang Hilang',
      value: lostTotal,
      sub: 'Total laporan kehilangan',
      icon: AlertCircle,
      iconClass: 'bg-amber-50 text-[#A8540A] border-amber-200/70',
    },
    {
      label: 'Barang Temuan',
      value: foundTotal,
      sub: 'Total laporan temuan',
      icon: PackageSearch,
      iconClass: 'bg-[#E4F1E8] text-[#155E38] border-[#155E38]/20',
    },
    {
      label: 'Kasus Selesai',
      value: completedTotal,
      sub: `Rasio selesai ${resolvedPct}%`,
      icon: CheckCircle2,
      iconClass: 'bg-emerald-50 text-[#1B7A43] border-emerald-200/70',
    },
    {
      label: 'Dititipkan di Pos',
      value: inPosTotal,
      sub: onOpenOperations ? 'Klik untuk cek antrean pos' : 'Tersimpan di Pos Satpam',
      icon: ShieldCheck,
      iconClass: 'bg-blue-50 text-[#1C5DA8] border-blue-200/70',
      onClick: onOpenOperations,
    },
  ]

  return (
    <div className="flex flex-col gap-5 text-left">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {metrics.map((metric) => {
          const Icon = metric.icon
          const cardBody = (
            <>
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-[#44574B]">{metric.label}</span>
                <span
                  className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${metric.iconClass}`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <span className="text-2xl font-bold text-[#14261B] tabular-nums leading-tight">
                {metric.value}
              </span>
              <span className="text-[11px] text-[#44574B] truncate">{metric.sub}</span>
            </>
          )

          if (metric.onClick) {
            return (
              <button
                key={metric.label}
                type="button"
                onClick={metric.onClick}
                className="rounded-2xl border border-slate-200/90 bg-white hover:border-[#155E38]/40 hover:bg-[#F8FAFC] p-4 shadow-[0_2px_8px_rgba(20,38,27,0.03)] flex flex-col gap-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                {cardBody}
              </button>
            )
          }

          return (
            <div
              key={metric.label}
              className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_2px_8px_rgba(20,38,27,0.03)] flex flex-col gap-1.5"
            >
              {cardBody}
            </div>
          )
        })}
      </div>

      {isAdminMode && (onOpenOperations || onOpenLocations) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {onOpenOperations && (
            <button
              type="button"
              onClick={onOpenOperations}
              className="group min-h-[44px] rounded-2xl border border-slate-200/90 bg-white hover:border-[#155E38]/40 p-3.5 shadow-[0_2px_8px_rgba(20,38,27,0.03)] flex items-center justify-between gap-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#E4F1E8] text-[#155E38] flex items-center justify-center shrink-0">
                  <QrCode className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-[#14261B] block truncate">
                    Operasional Pos
                  </span>
                  <span className="text-[11px] text-[#44574B] block truncate">
                    Scan QR/OTP &amp; review klaim
                  </span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#44574B] group-hover:text-[#155E38] shrink-0 transition-colors" aria-hidden="true" />
            </button>
          )}

          {onOpenLocations && (
            <button
              type="button"
              onClick={onOpenLocations}
              className="group min-h-[44px] rounded-2xl border border-slate-200/90 bg-white hover:border-[#155E38]/40 p-3.5 shadow-[0_2px_8px_rgba(20,38,27,0.03)] flex items-center justify-between gap-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-slate-100 text-[#155E38] flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-[#14261B] block truncate">
                    Master Lokasi &amp; QR
                  </span>
                  <span className="text-[11px] text-[#44574B] block truncate">
                    {totalBuildings} gedung · {totalSecurityPosts} pos satpam
                  </span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#44574B] group-hover:text-[#155E38] shrink-0 transition-colors" aria-hidden="true" />
            </button>
          )}

          {onOpenOperations && (
            <button
              type="button"
              onClick={onOpenOperations}
              className="group min-h-[44px] rounded-2xl border border-slate-200/90 bg-white hover:border-[#155E38]/40 p-3.5 shadow-[0_2px_8px_rgba(20,38,27,0.03)] flex items-center justify-between gap-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-amber-50 text-[#A8540A] flex items-center justify-center shrink-0">
                  <Database className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-[#14261B] block truncate">
                    Indeks Vector AI
                  </span>
                  <span className="text-[11px] text-[#44574B] block truncate">
                    {pendingVectorCount === null
                      ? 'Cek antrean pencocokan AI'
                      : `${pendingVectorCount} laporan menunggu indeks`}
                  </span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#44574B] group-hover:text-[#155E38] shrink-0 transition-colors" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section
          aria-labelledby="building-hotspots-title"
          className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col gap-3"
        >
          <div>
            <h2 id="building-hotspots-title" className="text-sm font-bold text-[#14261B]">
              Hotspot per Gedung
            </h2>
            <p className="text-xs text-[#44574B]">
              Urutan gedung berdasarkan total laporan hilang dan temuan
            </p>
          </div>

          {data.buildingHotspots.length === 0 ? (
            <p className="text-xs text-[#44574B] py-4">Belum ada data gedung tercatat.</p>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-[#44574B]">
                      <th className="py-2.5 pr-3">Gedung</th>
                      <th className="py-2.5 px-2 text-right">Hilang</th>
                      <th className="py-2.5 px-2 text-right">Temuan</th>
                      <th className="py-2.5 px-2 text-right">Selesai</th>
                      <th className="py-2.5 pl-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {data.buildingHotspots.map((b) => (
                      <tr key={b.buildingId}>
                        <td className="py-3 pr-3 font-medium text-[#14261B]">
                          <span className="font-bold mr-1.5">{b.buildingCode}</span>
                          <span className="text-[#44574B]">{b.buildingName}</span>
                        </td>
                        <td className="py-3 px-2 text-right tabular-nums text-[#44574B]">
                          {b.lostCount}
                        </td>
                        <td className="py-3 px-2 text-right tabular-nums text-[#44574B]">
                          {b.foundCount}
                        </td>
                        <td className="py-3 px-2 text-right tabular-nums text-[#155E38] font-semibold">
                          {b.completedCount}
                        </td>
                        <td className="py-3 pl-2 text-right tabular-nums font-bold text-[#14261B]">
                          {b.totalReports}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="md:hidden divide-y divide-slate-100">
                {data.buildingHotspots.map((b) => (
                  <li key={b.buildingId} className="py-3 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#14261B]">
                        {b.buildingCode} · {b.buildingName}
                      </span>
                      <span className="text-xs font-bold text-[#155E38] tabular-nums">
                        {b.totalReports} laporan
                      </span>
                    </div>
                    <span className="text-xs text-[#44574B] tabular-nums">
                      Hilang {b.lostCount} · Temuan {b.foundCount} · Selesai {b.completedCount}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <div className="lg:col-span-5 flex flex-col gap-5">
          <section
            aria-labelledby="room-hotspots-title"
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col gap-3"
          >
            <div>
              <h2 id="room-hotspots-title" className="text-sm font-bold text-[#14261B]">
                Top 10 Ruangan &amp; Titik Rawan
              </h2>
              <p className="text-xs text-[#44574B]">Lokasi spesifik dengan laporan terbanyak</p>
            </div>

            {data.roomHotspots.length === 0 ? (
              <p className="text-xs text-[#44574B] py-2">Belum ada titik ruangan dengan laporan.</p>
            ) : (
              <ol className="divide-y divide-slate-100">
                {data.roomHotspots.map((room, index) => (
                  <li key={room.roomId} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-baseline gap-2.5 min-w-0">
                      <span className="text-xs font-bold text-[#44574B] tabular-nums w-5 shrink-0">
                        {index + 1}.
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#14261B] truncate">
                          {room.roomName}
                        </p>
                        <p className="text-xs text-[#44574B] truncate">
                          Lantai {room.floorNumber}, {room.buildingName}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#14261B] tabular-nums shrink-0">
                      {room.totalReports}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section
            aria-labelledby="category-breakdown-title"
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col gap-3"
          >
            <div>
              <h2 id="category-breakdown-title" className="text-sm font-bold text-[#14261B]">
                Sebaran Kategori Barang
              </h2>
              <p className="text-xs text-[#44574B]">Akumulasi seluruh laporan aktif dan selesai</p>
            </div>

            {categories.length === 0 ? (
              <p className="text-xs text-[#44574B] py-2">Belum ada data kategori.</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {categories.map((item) => {
                  const pct = Math.max(8, Math.round((item.count / maxCategoryCount) * 100))
                  return (
                    <div key={item.category} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#14261B]">
                          {CATEGORY_LABELS[item.category] ?? item.category}
                        </span>
                        <span className="font-bold text-[#14261B] tabular-nums">
                          {item.count}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#155E38]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
