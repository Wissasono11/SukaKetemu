import React, { useState } from 'react'
import { sileo } from 'sileo'
import { Check, CheckCircle2, ChevronDown, ChevronUp, MapPin, Package, Pencil, Shield, Trash2, X } from 'lucide-react'
import type { UserReportItem } from '../../types/lostFound'
import {
  fetchReportClaims,
  verifyHandoverOtp,
  verifyReportClaim,
  type ReportIncomingClaim,
} from '../../services/claimService'

interface MyReportCardProps {
  item: UserReportItem
  onOpenAiMatch?: () => void
  onNavigateToPos?: (posName: string) => void
  onReportUpdated?: () => void
  onEdit?: (item: UserReportItem) => void
  onCloseReport?: (item: UserReportItem) => void
  onDelete?: (item: UserReportItem) => void
  isClosing?: boolean
}

function formatReportedDate(rawDate: string): string {
  const parsed = Date.parse(rawDate)
  if (Number.isNaN(parsed) || !rawDate.includes('T')) {
    return rawDate
  }
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(parsed))
}

export const MyReportCard: React.FC<MyReportCardProps> = ({
  item,
  onOpenAiMatch,
  onNavigateToPos,
  onReportUpdated,
  onEdit,
  onCloseReport,
  onDelete,
  isClosing = false,
}) => {
  const isLost = item.type === 'lost'
  const canManageClaims = !isLost && item.status !== 'selesai'
  const canEditOrDelete = item.status !== 'selesai'
  const canMarkComplete = isLost && item.status !== 'selesai'
  const [showClaims, setShowClaims] = useState(false)
  const [claims, setClaims] = useState<ReportIncomingClaim[]>([])
  const [loadingClaims, setLoadingClaims] = useState(false)
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({})
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null)

  const loadClaims = async () => {
    setLoadingClaims(true)
    try {
      const list = await fetchReportClaims(item.id)
      setClaims(list)
    } catch (err) {
      sileo.error({
        title: 'Gagal memuat klaim masuk',
        description: err instanceof Error ? err.message : 'Coba lagi nanti.',
      })
    } finally {
      setLoadingClaims(false)
    }
  }

  const handleToggleClaims = () => {
    const next = !showClaims
    setShowClaims(next)
    if (next) void loadClaims()
  }

  const handleDecision = async (claimId: string, decision: 'APPROVE' | 'REJECT') => {
    try {
      await verifyReportClaim(claimId, decision)
      sileo.success({
        title: decision === 'APPROVE' ? 'Klaim disetujui' : 'Klaim ditolak',
        description:
          decision === 'APPROVE'
            ? 'Pemohon menerima tiket QR & OTP 6-digit.'
            : 'Klaim telah ditolak.',
      })
      await loadClaims()
      onReportUpdated?.()
    } catch (err) {
      sileo.error({
        title: 'Verifikasi gagal',
        description: err instanceof Error ? err.message : 'Tidak dapat memproses.',
      })
    }
  }

  const handleHandover = async (claimId: string) => {
    const otp = (otpInputs[claimId] || '').trim()
    if (!/^\d{6}$/.test(otp)) {
      sileo.error({ title: 'OTP harus 6 digit angka' })
      return
    }
    try {
      const res = await verifyHandoverOtp({ claimId, otp })
      sileo.success({ title: 'Serah terima selesai', description: res.message })
      await loadClaims()
      onReportUpdated?.()
    } catch (err) {
      sileo.error({
        title: 'OTP tidak valid',
        description: err instanceof Error ? err.message : 'Periksa kode OTP 6-digit.',
      })
    }
  }

  return (
    <article className="px-3.5 py-3.5 bg-white flex flex-col gap-2.5 text-left">
      <div className="flex items-start gap-3">
        <div className="relative w-12 h-12 rounded-lg bg-slate-100 overflow-hidden border border-slate-200 flex-shrink-0 flex items-center justify-center">
          {item.imageUrl && failedImageUrl !== item.imageUrl ? (
            <img
              src={item.imageUrl}
              alt={item.title}
              width={48}
              height={48}
              onError={() => setFailedImageUrl(item.imageUrl ?? null)}
              className="w-full h-full object-cover"
            />
          ) : (
            <Package className="w-5 h-5 text-slate-400" aria-hidden="true" />
          )}
        </div>

        <div className="flex flex-col flex-1 min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <span
              className={`text-[11px] font-bold ${
                isLost ? 'text-[#92400E]' : 'text-[#0F4A2C]'
              }`}
            >
              {isLost ? 'Hilang' : 'Temuan'}
            </span>
            <span className="text-[11px] text-[#44574B] tabular-nums whitespace-nowrap">
              {formatReportedDate(item.reportedDate)}
            </span>
          </div>

          <h4 className="text-xs font-bold text-[#14261B] truncate mt-0.5">
            {item.title}
          </h4>

          <div className="text-[11px] text-[#44574B] flex items-center gap-1 mt-0.5 truncate">
            <MapPin className="w-3 h-3 text-[#155E38] flex-shrink-0" aria-hidden="true" />
            <span className="truncate">{item.locationDetail}</span>
          </div>
        </div>
      </div>

      {/* Baris Status & Aksi Kontekstual */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:pl-15">
        {item.status === 'cocok_ai' && (
          <>
            <span className="text-[11px] font-semibold text-[#92400E]">
              {item.statusLabel}
            </span>
            {onOpenAiMatch && isLost && (
              <button
                type="button"
                onClick={onOpenAiMatch}
                className="min-h-[44px] px-3 py-1.5 rounded-lg bg-[#E4F1E8] hover:bg-[#D4E8DC] text-xs font-bold text-[#0F4A2C] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                Tinjau Kecocokan
              </button>
            )}
          </>
        )}

        {item.status === 'dititipkan' && (
          <>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F4A2C]">
              <Shield className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
              {item.statusLabel}
            </span>
            {item.posName && onNavigateToPos && (
              <button
                type="button"
                onClick={() => onNavigateToPos(item.posName!)}
                className="min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#155E38] hover:bg-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                Lokasi Pos
              </button>
            )}
          </>
        )}

        {item.status === 'mencari' && (
          <span className="text-[11px] text-[#44574B] font-medium">
            {item.statusLabel}
          </span>
        )}

        {item.status === 'selesai' && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#155E38]">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isLost ? 'Barang telah ditemukan' : 'Telah diserahterimakan'}</span>
          </span>
        )}

        {canManageClaims && (
          <button
            type="button"
            onClick={handleToggleClaims}
            className="min-h-[44px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#E4F1E8] text-xs font-semibold text-[#14261B] inline-flex items-center gap-1"
          >
            <span>Klaim Masuk</span>
            {showClaims ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}

        {(canEditOrDelete || canMarkComplete) && (
          <div className="flex flex-wrap items-center gap-1.5 ml-auto">
            {canMarkComplete && onCloseReport && (
              <button
                type="button"
                disabled={isClosing}
                onClick={() => onCloseReport(item)}
                className="min-h-[44px] px-3 py-1.5 rounded-lg bg-[#E4F1E8] hover:bg-[#D4E8DC] text-xs font-bold text-[#155E38] inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isClosing ? 'Menyimpan...' : 'Tandai Selesai'}</span>
              </button>
            )}
            {canEditOrDelete && onEdit && (
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="min-h-[44px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#155E38] inline-flex items-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Edit</span>
              </button>
            )}
            {canEditOrDelete && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(item)}
                className="min-h-[44px] px-3 py-1.5 rounded-lg border border-red-200 bg-red-50/70 hover:bg-red-100 text-xs font-semibold text-[#B3261E] inline-flex items-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B3261E]"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hapus</span>
              </button>
            )}
          </div>
        )}
      </div>

      {showClaims && (
        <div className="sm:ml-15 p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col gap-2">
          {loadingClaims ? (
            <span className="text-xs text-[#44574B]">Memuat pengajuan klaim...</span>
          ) : claims.length === 0 ? (
            <span className="text-xs text-[#44574B]">Belum ada pengajuan klaim untuk barang ini.</span>
          ) : (
            claims.map((c) => (
              <div
                key={c.id}
                className="p-2.5 rounded-lg bg-white border border-slate-200 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#14261B]">
                    {c.claimant.name} {c.claimant.nimNip ? `(${c.claimant.nimNip})` : ''}
                  </span>
                  <span className="text-[11px] font-semibold text-[#155E38]">{c.status}</span>
                </div>
                <p className="text-xs text-[#44574B]">{c.challengeAnswer}</p>

                {c.status === 'PENDING' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDecision(c.id, 'APPROVE')}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-[#155E38] text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> Setujui
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDecision(c.id, 'REJECT')}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-red-50 text-[#B3261E] border border-red-200 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" /> Tolak
                    </button>
                  </div>
                )}

                {c.status === 'VERIFIED' && item.custody === 'dibawa_penemu' && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpInputs[c.id] || ''}
                      onChange={(e) =>
                        setOtpInputs((p) => ({
                          ...p,
                          [c.id]: e.target.value.replace(/\D/g, '').slice(0, 6),
                        }))
                      }
                      placeholder="OTP 6 digit pemilik"
                      className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleHandover(c.id)}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-[#155E38] text-white text-xs font-bold"
                    >
                      Validasi Serah Terima
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </article>
  )
}
