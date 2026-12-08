import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { sileo } from 'sileo'
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  User,
  X,
  XCircle,
} from 'lucide-react'
import {
  fetchPosClaimQueue,
  fetchReportPrivateImageUrl,
  verifyReportClaim,
  type PosQueueItem,
} from '../../services/claimService'
import { useDialogA11y } from '../../hooks/useDialogA11y'

interface PosQueuePanelProps {
  refreshKey?: number
  onQueueChanged?: () => void
}

type QueueStatusFilter = 'ALL' | 'PENDING' | 'VERIFIED'

function formatShortTime(iso: string): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000))
  if (diffMin < 1) return 'Baru saja'
  if (diffMin < 60) return `${diffMin}m lalu`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour}j lalu`
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
}

export const PosQueuePanel: React.FC<PosQueuePanelProps> = ({
  refreshKey = 0,
  onQueueChanged,
}) => {
  const [items, setItems] = useState<PosQueueItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<QueueStatusFilter>('ALL')
  const [searchQuery, setSearchQuery] = useState('')

  const [selected, setSelected] = useState<PosQueueItem | null>(null)
  const [privateImgUrl, setPrivateImgUrl] = useState<string | null>(null)
  const [isLoadingPrivateImg, setIsLoadingPrivateImg] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)

  const closeReviewModal = useCallback(() => {
    if (isVerifying) return
    setSelected(null)
    setPrivateImgUrl(null)
  }, [isVerifying])

  const { containerRef, handleBackdropMouseDown } = useDialogA11y(
    Boolean(selected),
    closeReviewModal
  )

  const loadQueue = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const data = await fetchPosClaimQueue()
      setItems(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat antrean Pos Satpam.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    fetchPosClaimQueue()
      .then((data) => {
        if (!active) return
        setItems(data)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Gagal memuat antrean Pos Satpam.')
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [refreshKey])

  const openReviewModal = async (item: PosQueueItem) => {
    setSelected(item)
    setPrivateImgUrl(null)
    if (!item.report.hasPrivateImage) return

    setIsLoadingPrivateImg(true)
    try {
      const res = await fetchReportPrivateImageUrl(item.report.id)
      setPrivateImgUrl(res.signedUrl)
    } catch {
      setPrivateImgUrl(null)
    } finally {
      setIsLoadingPrivateImg(false)
    }
  }

  const handleDecision = async (decision: 'APPROVE' | 'REJECT') => {
    if (!selected) return
    setIsVerifying(true)
    try {
      await verifyReportClaim(selected.id, decision)
      sileo.success({
        title: decision === 'APPROVE' ? 'Klaim disetujui' : 'Klaim ditolak',
        description:
          decision === 'APPROVE'
            ? 'Tiket QR & OTP 6-digit telah diterbitkan untuk pemohon.'
            : 'Klaim ditolak dan barang tetap tersedia untuk klaim lain.',
      })
      setSelected(null)
      setPrivateImgUrl(null)
      await loadQueue()
      onQueueChanged?.()
    } catch (err) {
      sileo.error({
        title: 'Gagal memproses verifikasi klaim',
        description: err instanceof Error ? err.message : 'Silakan coba lagi.',
      })
    } finally {
      setIsVerifying(false)
    }
  }

  const pendingCount = useMemo(
    () => items.filter((item) => item.status === 'PENDING').length,
    [items]
  )
  const verifiedCount = useMemo(
    () => items.filter((item) => item.status === 'VERIFIED').length,
    [items]
  )

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return items.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false
      if (!q) return true
      return (
        item.report.title.toLowerCase().includes(q) ||
        item.claimant.name.toLowerCase().includes(q) ||
        (item.claimant.nimNip ?? '').toLowerCase().includes(q) ||
        (item.report.custodyRoom?.name ?? '').toLowerCase().includes(q)
      )
    })
  }, [items, searchQuery, statusFilter])

  const modalImage = privateImgUrl || selected?.report.publicImgUrl || null

  return (
    <>
      <section
        aria-labelledby="pos-queue-title"
        className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_2px_8px_rgba(20,38,27,0.03)] flex flex-col gap-4 text-left"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="pos-queue-title" className="text-sm font-bold text-[#14261B]">
              Antrean Pos Satpam
            </h2>
            <p className="text-xs text-[#44574B]">
              Verifikasi klaim barang titipan pos &amp; pantau pengambilan aktif.
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-bold text-[#92400E] tabular-nums">
              {pendingCount} Menunggu
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-bold text-[#1C5DA8] tabular-nums">
              {verifiedCount} Siap Diambil
            </span>
          </div>
        </div>

        {/* Filter & Search Bar (mengikuti gaya SearchBar & CategoryChips user dashboard) */}
        <div className="flex flex-col gap-2.5">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#44574B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama barang, pemohon, NIM/NIP, atau pos..."
              aria-label="Cari antrean pos satpam"
              className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-[#14261B] placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'ALL', label: `Semua (${items.length})` },
                { id: 'PENDING', label: `Menunggu Verifikasi (${pendingCount})` },
                { id: 'VERIFIED', label: `Siap Diambil (${verifiedCount})` },
              ] as const
            ).map((pill) => {
              const active = statusFilter === pill.id
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusFilter(pill.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                    active
                      ? 'bg-[#155E38] border-[#155E38] text-white'
                      : 'bg-slate-50 border-slate-200 text-[#44574B] hover:bg-white hover:text-[#14261B]'
                  }`}
                >
                  {pill.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Queue Content */}
        {isLoading ? (
          <div className="flex flex-col gap-2.5" aria-busy="true">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-20 rounded-xl border border-slate-200 bg-slate-50/70"
              />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50/60 p-4 flex flex-col gap-2.5"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B3261E] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs font-medium text-[#B3261E]">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadQueue()}
              className="self-start min-h-[44px] px-3.5 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold transition-colors"
            >
              Muat Ulang Antrean
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center flex flex-col items-center gap-1.5">
            <ShieldCheck className="w-6 h-6 text-[#155E38]" aria-hidden="true" />
            <p className="text-xs font-bold text-[#14261B]">
              {items.length === 0
                ? 'Belum ada klaim aktif di Pos Satpam'
                : 'Tidak ada antrean yang cocok dengan filter'}
            </p>
            <p className="text-xs text-[#44574B]">
              Klaim baru untuk barang titipan pos akan muncul otomatis di sini.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {filteredItems.map((item) => {
              const isPending = item.status === 'PENDING'
              return (
                <li
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-14 h-14 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                      {item.report.publicImgUrl ? (
                        <img
                          src={item.report.publicImgUrl}
                          alt={item.report.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Package className="w-5 h-5 text-slate-400" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0 flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            isPending
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#EFF6FF] text-[#1C5DA8]'
                          }`}
                        >
                          {isPending ? 'Menunggu Verifikasi' : 'Siap Diambil'}
                        </span>
                        <span className="text-[11px] text-[#44574B]">
                          {formatShortTime(item.createdAt)}
                        </span>
                      </div>

                      <h3 className="text-sm font-bold text-[#14261B] truncate">
                        {item.report.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#44574B]">
                        <span className="inline-flex items-center gap-1 truncate">
                          <User className="w-3.5 h-3.5 shrink-0 text-[#155E38]" aria-hidden="true" />
                          <span>
                            {item.claimant.name}
                            {item.claimant.nimNip ? ` (${item.claimant.nimNip})` : ''}
                          </span>
                        </span>
                        {item.report.custodyRoom && (
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin className="w-3.5 h-3.5 shrink-0 text-[#155E38]" aria-hidden="true" />
                            <span>{item.report.custodyRoom.name}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void openReviewModal(item)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                      isPending
                        ? 'bg-[#155E38] hover:bg-[#0F4A2C] text-white'
                        : 'border border-slate-200 bg-white hover:bg-slate-50 text-[#14261B]'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isPending ? 'Review Klaim' : 'Lihat Detail'}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Bottom Sheet / Centered Review Modal (A2) */}
      {selected && (
        <div
          onMouseDown={handleBackdropMouseDown}
          className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-claim-modal-title"
        >
          <div
            ref={containerRef}
            className="w-full max-w-md sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl max-h-[92vh] overflow-y-auto overscroll-contain p-5 shadow-lg border border-slate-100 flex flex-col gap-4 text-left"
          >
            <div className="flex items-start justify-between gap-3 pb-2 border-b border-slate-100">
              <div className="min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#155E38]">
                  Verifikasi Klaim Pos Satpam
                </span>
                <h3
                  id="review-claim-modal-title"
                  className="text-sm font-bold text-[#14261B] truncate mt-0.5"
                >
                  {selected.report.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeReviewModal}
                aria-label="Tutup detail klaim"
                className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#44574B] transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* 1. Foto Asli Privat (Tanpa Blur) */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#14261B]">Foto Referensi Barang</span>
                {privateImgUrl && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#E4F1E8] text-[#155E38] text-[11px] font-bold">
                    Foto Asli Privat
                  </span>
                )}
              </div>
              <div className="w-full h-52 rounded-xl border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center">
                {isLoadingPrivateImg ? (
                  <span className="text-xs text-[#44574B]">Memuat foto asli privat...</span>
                ) : modalImage ? (
                  <img
                    src={modalImage}
                    alt={selected.report.title}
                    className="w-full h-full object-contain bg-slate-900/5"
                  />
                ) : (
                  <span className="text-xs text-[#44574B]">Foto tidak tersedia</span>
                )}
              </div>
            </div>

            {/* 2. Jawaban Ciri Khas Pemohon */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#14261B]">
                Jawaban Ciri Khas Pemohon
              </span>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-[#14261B] leading-relaxed">
                {selected.challengeAnswer}
              </div>
            </div>

            {/* 3. Identitas Pemohon & Lokasi Pos */}
            <div className="rounded-xl border border-slate-200 bg-white p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-[#44574B] block">Pemohon Klaim</span>
                <span className="font-bold text-[#14261B]">
                  {selected.claimant.name}
                  {selected.claimant.nimNip ? ` · ${selected.claimant.nimNip}` : ''}
                </span>
              </div>
              <div>
                <span className="text-[#44574B] block">Titik Penitipan</span>
                <span className="font-bold text-[#14261B]">
                  {selected.report.custodyRoom?.name || 'Pos Satpam'}
                </span>
              </div>
            </div>

            {/* 4. Aksi Verifikasi */}
            {selected.status === 'PENDING' ? (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={() => void handleDecision('REJECT')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-[#B3261E] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
                >
                  <XCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Tolak</span>
                </button>
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={() => void handleDecision('APPROVE')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>{isVerifying ? 'Menyimpan...' : 'Setujui Klaim'}</span>
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-[#EFF6FF] border border-blue-200 p-3 text-xs text-[#1C5DA8] leading-relaxed">
                Klaim ini sudah berstatus <strong>Siap Diambil</strong>. Minta pemohon menunjukkan
                QR Tiket &amp; OTP 6-digit untuk divalidasi pada pemindai serah terima.
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
