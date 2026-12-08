import React, { useCallback, useRef, useState } from 'react'
import { sileo } from 'sileo'
import { Camera, X } from 'lucide-react'
import { verifyHandoverOtp } from '../../services/claimService'
import { useQrCameraScanner } from '../../hooks/useQrCameraScanner'

interface HandoverScannerCardProps {
  onVerified?: () => void
}

export const HandoverScannerCard: React.FC<HandoverScannerCardProps> = ({ onVerified }) => {
  const [qrToken, setQrToken] = useState('')
  const [otp, setOtp] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isCameraOpen, setIsCameraOpen] = useState(false)
  const otpInputRef = useRef<HTMLInputElement>(null)

  const handleDecode = useCallback((decodedText: string) => {
    const trimmed = decodedText.trim()
    if (trimmed.startsWith('SUKA-TKT:')) {
      const [, ticketNum, codeOtp] = trimmed.split(':')
      if (ticketNum) setQrToken(ticketNum)
      if (codeOtp && /^\d{6}$/.test(codeOtp)) setOtp(codeOtp)
    } else {
      setQrToken(trimmed)
    }
    setIsCameraOpen(false)
    sileo.success({ title: 'QR tiket terbaca', description: 'Lanjutkan verifikasi OTP.' })
    window.setTimeout(() => otpInputRef.current?.focus(), 60)
  }, [])

  const { scannerId, cameraStatus, requestCamera } = useQrCameraScanner({
    enabled: isCameraOpen,
    onDecode: handleDecode,
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!qrToken.trim() || !/^\d{6}$/.test(otp.trim())) {
      sileo.error({ title: 'Masukkan Token QR dan OTP 6-digit' })
      return
    }
    setIsSubmitting(true)
    try {
      const res = await verifyHandoverOtp({
        qrTicketToken: qrToken.trim(),
        otp: otp.trim(),
      })
      setQrToken('')
      setOtp('')
      sileo.success({ title: 'Serah terima tervalidasi', description: res.message })
      onVerified?.()
    } catch (err) {
      sileo.error({
        title: 'Validasi serah terima gagal',
        description: err instanceof Error ? err.message : 'Periksa token QR dan OTP.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section
      aria-labelledby="handover-scanner-title"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col gap-4 text-left"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="handover-scanner-title" className="text-sm font-bold text-[#14261B]">
            Validasi Serah Terima Pos (QR &amp; OTP)
          </h2>
          <p className="text-xs text-[#44574B]">
            Pindai QR tiket pemilik barang atau ketik token beserta OTP 6-digit.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCameraOpen((prev) => !prev)}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#14261B] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
        >
          {isCameraOpen ? (
            <>
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Tutup Kamera</span>
            </>
          ) : (
            <>
              <Camera className="w-4 h-4 text-[#155E38]" aria-hidden="true" />
              <span>Scan QR Kamera</span>
            </>
          )}
        </button>
      </div>

      {isCameraOpen && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col items-center gap-2">
          <div id={scannerId} className="w-full max-w-xs overflow-hidden rounded-lg" />
          {cameraStatus === 'loading' && (
            <p className="text-xs text-[#44574B]">
              Menghubungkan sensor kamera... Izinkan akses kamera bila diminta browser.
            </p>
          )}
          {(cameraStatus === 'unavailable' ||
            cameraStatus === 'denied' ||
            cameraStatus === 'policy-blocked') && (
            <div className="flex flex-col items-center gap-2 text-center">
              <p role="alert" className="text-xs font-medium text-[#B3261E]">
                {cameraStatus === 'policy-blocked'
                  ? 'Kamera diblokir oleh kebijakan domain portal. Masukkan token QR secara manual.'
                  : cameraStatus === 'denied'
                    ? 'Izin kamera belum diaktifkan. Klik Izinkan Kamera atau masukkan token manual.'
                    : 'Kamera tidak tersedia. Pastikan memakai HTTPS atau masukkan token QR manual.'}
              </p>
              {cameraStatus !== 'policy-blocked' && (
                <button
                  type="button"
                  onClick={() => void requestCamera()}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{cameraStatus === 'denied' ? 'Izinkan Kamera' : 'Coba Aktifkan Kamera'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-6 flex flex-col gap-1.5">
          <label htmlFor="handover-token" className="text-xs font-bold text-[#14261B]">
            Token Tiket QR
          </label>
          <input
            id="handover-token"
            type="text"
            required
            value={qrToken}
            onChange={(e) => setQrToken(e.target.value)}
            placeholder="SKT-TKT-..."
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono text-[#14261B] placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
          />
        </div>

        <div className="sm:col-span-3 flex flex-col gap-1.5">
          <label htmlFor="handover-otp" className="text-xs font-bold text-[#14261B]">
            OTP 6-Digit
          </label>
          <input
            ref={otpInputRef}
            id="handover-otp"
            type="text"
            inputMode="numeric"
            required
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="Dari HP pemilik"
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono tracking-widest text-[#14261B] placeholder:text-slate-500 placeholder:tracking-normal placeholder:font-sans placeholder:text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
          />
        </div>

        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2"
          >
            {isSubmitting ? 'Memvalidasi...' : 'Selesaikan'}
          </button>
        </div>
      </form>
    </section>
  )
}
