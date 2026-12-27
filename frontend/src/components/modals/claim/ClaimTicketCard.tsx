import React, { useState, useEffect } from 'react'
import { sileo } from 'sileo'
import {
  MapPin,
  Copy,
  ChevronRight,
  AlertCircle,
  Check,
  Clock,
  RefreshCw,
  Package,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import type { ClaimTicket } from '../../../types/lostFound'
import { useCopyToClipboard } from '../../../hooks/useCopyToClipboard'
import { regenerateClaimOtp } from '../../../services/claimService'

interface ClaimTicketCardProps {
  ticket: ClaimTicket
  onNavigateToPos?: (posName: string) => void
  onRequestCancel: (ticketId: string) => void
}

export const ClaimTicketCard: React.FC<ClaimTicketCardProps> = ({
  ticket,
  onNavigateToPos,
  onRequestCancel,
}) => {
  const { copied: copiedOtp, copy: copyOtp } = useCopyToClipboard()
  const { copied: copiedToken, copy: copyToken } = useCopyToClipboard()
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(ticket.otpExpiresInSeconds ?? 285)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [overrideOtp, setOverrideOtp] = useState<{
    ticketId: string
    otp: string
    qrTicketToken?: string
  } | null>(null)
  const currentOtp = overrideOtp?.ticketId === ticket.id ? overrideOtp.otp : ticket.otpCode
  const currentQrValue =
    (overrideOtp?.ticketId === ticket.id ? overrideOtp.qrTicketToken : undefined) ??
    ticket.qrTicketToken ??
    `SUKA-TKT:${ticket.ticketNumber}:${currentOtp}`

  const isReady = ticket.status === 'ready_for_pickup'

  useEffect(() => {
    setSecondsLeft(ticket.otpExpiresInSeconds ?? 285)
  }, [ticket.id, ticket.otpExpiresInSeconds])

  useEffect(() => {
    if (!isReady || secondsLeft <= 0) return
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(interval)
  }, [isReady, secondsLeft])

  const handleCopyOtp = async (otp: string) => {
    const ok = await copyOtp(otp)
    if (ok) {
      sileo.success({
        title: 'Kode OTP disalin',
        description: 'Tunjukkan kode 6-digit ini kepada petugas Pos Satpam.',
      })
    } else {
      sileo.error({
        title: 'Gagal menyalin kode OTP',
        description: 'Salin angka OTP secara manual dari kartu tiket.',
      })
    }
  }

  const handleCopyToken = async (token: string) => {
    const ok = await copyToken(token)
    if (ok) {
      sileo.success({
        title: 'Token QR disalin',
        description: 'Token tiket siap ditempel di form validasi serah terima.',
      })
    } else {
      sileo.error({
        title: 'Gagal menyalin token QR',
        description: 'Salin token tiket secara manual dari kartu tiket.',
      })
    }
  }

  const handleRegenerateOtp = async () => {
    setIsRefreshing(true)
    try {
      const { otpCode, ttlSeconds, qrTicketToken } = await regenerateClaimOtp(ticket.id)
      setOverrideOtp({ ticketId: ticket.id, otp: otpCode, qrTicketToken })
      setSecondsLeft(ttlSeconds)
      sileo.success({
        title: 'Kode OTP diperbarui',
        description: 'Kode baru berlaku 5 menit untuk pengambilan barang.',
      })
    } catch {
      sileo.error({
        title: 'Gagal memperbarui OTP',
        description: 'Periksa koneksi Anda. Kode OTP terakhir masih dapat dicoba.',
      })
    } finally {
      setIsRefreshing(false)
    }
  }

  const minutes = Math.floor(secondsLeft / 60)
  const seconds = secondsLeft % 60
  const formattedTtl = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  return (
    <div className="flex flex-col gap-3">
      {/* Kartu Tiket Digital Berlubang (Boarding Pass Style) */}
      <div className="relative rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {/* Bagian Atas Tiket */}
        <div className="p-4 flex flex-col gap-3 bg-gradient-to-b from-[#E4F1E8]/30 to-white">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold tracking-wider text-[#155E38] bg-[#E4F1E8] px-2 py-0.5 rounded-md">
              #{ticket.ticketNumber}
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0F4A2C] bg-[#E4F1E8] px-2.5 py-0.5 rounded-full border border-[#155E38]/20">
              <span className="w-1.5 h-1.5 rounded-full bg-[#155E38]" aria-hidden="true" />
              {ticket.statusLabel}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {ticket.itemImageUrl && failedImageUrl !== ticket.itemImageUrl ? (
              <img
                src={ticket.itemImageUrl}
                alt={ticket.itemTitle}
                width={56}
                height={56}
                onError={() => setFailedImageUrl(ticket.itemImageUrl ?? null)}
                className="w-14 h-14 rounded-xl object-cover border border-slate-200 flex-shrink-0 bg-slate-100"
              />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 flex-shrink-0">
                <Package className="w-5 h-5" aria-hidden="true" />
              </div>
            )}
            <div className="flex flex-col">
              <span className="text-xs font-bold text-[#14261B] line-clamp-1">
                {ticket.itemTitle}
              </span>
              <span className="text-[11px] text-[#44574B] flex items-center gap-1 mt-0.5">
                <MapPin className="w-3 h-3 text-[#155E38] flex-shrink-0" />
                <span className="truncate">{ticket.posLocation}</span>
              </span>
              <span className="text-[10px] text-slate-500 mt-0.5">
                Batas Ambil: <strong>{ticket.pickupDeadline}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Garis Perforasi Sobekan Tiket */}
        <div className="relative flex items-center justify-between px-2 py-1 bg-white">
          <div className="w-3 h-6 rounded-r-full bg-slate-100 border-r border-slate-200 -ml-2" />
          <div className="flex-1 border-b-2 border-dashed border-slate-200 mx-2" />
          <div className="w-3 h-6 rounded-l-full bg-slate-100 border-l border-slate-200 -mr-2" />
        </div>

        {/* Bagian Bawah Tiket (QR & OTP Rahasia — hanya tampil setelah disetujui) */}
        {isReady && ticket.qrTicketToken ? (
        <div className="p-4 pt-2 flex flex-col items-center text-center gap-2.5 bg-white">
          {/* Kotak QR Code */}
          <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs flex flex-col items-center">
            <div className="w-28 h-28 bg-white rounded-lg p-2 flex items-center justify-center border border-slate-100 shadow-xs">
              <QRCodeSVG
                value={currentQrValue}
                size={96}
                level="M"
              />
            </div>
            <span className="text-[11px] text-slate-600 font-mono mt-1">
              SCANNER RESMI POS SATPAM
            </span>
            <button
              type="button"
              onClick={() => handleCopyToken(currentQrValue)}
              className="mt-1.5 inline-flex max-w-full items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[11px] font-mono text-[#14261B] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              aria-label={`Salin token tiket QR ${currentQrValue}`}
              title="Salin token tiket untuk input manual"
            >
              <span className="truncate max-w-[210px]">{currentQrValue}</span>
              {copiedToken ? (
                <Check className="w-3 h-3 shrink-0 text-[#155E38]" aria-hidden="true" />
              ) : (
                <Copy className="w-3 h-3 shrink-0 text-slate-600" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Kode OTP 6-Digit Dinamis (TTL 5 Menit via Redis) */}
          <div className="flex flex-col items-center gap-1.5 w-full">
            <div className="flex items-center justify-between w-full px-1">
              <span className="text-[10px] text-[#44574B] font-semibold">
                KODE OTP PENGAMBILAN (6-DIGIT):
              </span>
              {isReady && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full transition-colors ${
                    secondsLeft === 0
                      ? 'bg-rose-100 text-rose-700'
                      : secondsLeft < 60
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-[#E4F1E8] text-[#155E38]'
                  }`}
                  title="Waktu aktif kode OTP"
                >
                  <Clock className="w-3 h-3" />
                  <span>{secondsLeft > 0 ? `Berlaku ${formattedTtl}` : 'Kedaluwarsa'}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopyOtp(currentOtp)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 active:scale-95 transition-all min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
                aria-label={`Salin kode OTP 6-digit ${currentOtp}`}
                title="Klik untuk menyalin kode"
              >
                <span className="font-mono text-base font-black tracking-[0.25em] text-[#155E38]">
                  {currentOtp.slice(0, 3)} {currentOtp.slice(3)}
                </span>
                <span role="status" aria-live="polite" className="inline-flex items-center">
                  {copiedOtp ? (
                    <Check className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                  )}
                </span>
              </button>

              {isReady && (
                <button
                  type="button"
                  onClick={handleRegenerateOtp}
                  disabled={isRefreshing}
                  title="Buat kode OTP baru"
                  aria-label="Buat kode OTP baru"
                  className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-[#155E38] active:scale-95 transition-all disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#155E38]' : ''}`} aria-hidden="true" />
                </button>
              )}
            </div>

            <span className="text-[11px] text-[#44574B]">
              *Kode OTP berlaku 5 menit untuk verifikasi saat pengambilan barang.
            </span>
          </div>

          <div className="flex items-start gap-1.5 p-2 rounded-xl bg-[#FEF3C7]/60 border border-[#C59B27]/30 text-left w-full">
            <AlertCircle className="w-3.5 h-3.5 text-[#92400E] flex-shrink-0 mt-0.5" />
            <p className="text-[10px] text-[#92400E] leading-relaxed">
              Tunjukkan QR ini atau sebutkan OTP ke Satpam di <strong>{ticket.posLocation}</strong> beserta kartu identitas (KTM) Anda.
            </p>
          </div>
        </div>
        ) : (
          <div className="p-4 pt-2 bg-white">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#44574B] text-center leading-relaxed">
              QR Tiket &amp; OTP 6-digit otomatis terbit setelah petugas atau penemu menyetujui klaim Anda.
            </div>
          </div>
        )}
      </div>

      {/* Timeline Status 3-Tahap */}
      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-2.5">
        <span className="text-xs font-bold text-[#14261B]">
          Proses Verifikasi Klaim:
        </span>
        <div className="flex flex-col gap-2 relative pl-4 border-l-2 border-[#155E38]/30 ml-2">
          {ticket.timeline.map((step) => (
            <div key={step.step} className="relative flex flex-col">
              <div
                className={`absolute -left-[23px] top-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  step.isDone
                    ? 'bg-[#155E38] text-white'
                    : step.isCurrent
                    ? 'bg-[#C59B27] text-white ring-2 ring-[#FEF3C7]'
                    : 'bg-slate-200 text-slate-500'
                }`}
              >
                {step.isDone ? '✓' : step.step}
              </div>
              <span
                className={`text-xs font-bold ${
                  step.isCurrent
                    ? 'text-[#92400E]'
                    : step.isDone
                    ? 'text-[#0F4A2C]'
                    : 'text-slate-600'
                }`}
              >
                {step.title}
              </span>
              <span className="text-[10px] text-[#44574B]">
                {step.desc}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Tombol Aksi Rute & Batalkan */}
      <div className="flex flex-col gap-2 pt-1">
        <button
          type="button"
          onClick={() => onNavigateToPos?.(ticket.posLocation)}
          className="w-full py-3 px-4 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
        >
          <MapPin className="w-4 h-4 text-white" />
          <span>Rute Lokasi ke {ticket.posLocation.split('(')[0]}</span>
          <ChevronRight className="w-4 h-4" />
        </button>

        {!isReady && (
          <button
            type="button"
            onClick={() => onRequestCancel(ticket.id)}
            className="min-h-[44px] py-2 rounded-xl text-[11px] font-semibold text-[#44574B] hover:text-[#B3261E] hover:bg-red-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B3261E]"
          >
            Batalkan Pengajuan Klaim Ini
          </button>
        )}
      </div>
    </div>
  )
}
