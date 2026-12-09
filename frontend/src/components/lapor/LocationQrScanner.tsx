import React, { useCallback, useRef, useState } from 'react'
import { Camera, X, AlertCircle, Upload, Keyboard } from 'lucide-react'
import { CAMPUS_LOCATIONS } from '../../data/locations'
import { resolveLocationByQr, type LocationOption } from '../../services/locationService'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import { useQrCameraScanner } from '../../hooks/useQrCameraScanner'

interface LocationQrScannerProps {
  onScanSuccess: (location: LocationOption) => void
  onClose: () => void
}

export const LocationQrScanner: React.FC<LocationQrScannerProps> = ({
  onScanSuccess,
  onClose,
}) => {
  const [error, setError] = useState('')
  const [manualCode, setManualCode] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { containerRef, handleBackdropMouseDown } = useDialogA11y(true, onClose)

  const applyQrCode = useCallback(
    async (raw: string, notFoundMsg: string): Promise<boolean> => {
      const location = await resolveLocationByQr(raw)
      if (!location) {
        setError(notFoundMsg)
        return false
      }
      setError('')
      onScanSuccess(location)
      return true
    },
    [onScanSuccess]
  )

  const handleCameraDecode = useCallback(
    (decodedText: string) =>
      applyQrCode(decodedText, 'QR tidak dikenali sebagai QR lokasi SukaKetemu.'),
    [applyQrCode]
  )

  const { scannerId, cameraStatus, requestCamera, scanFile } = useQrCameraScanner({
    enabled: true,
    onDecode: handleCameraDecode,
  })

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const raw = manualCode.trim().toUpperCase()
    if (!raw) {
      setError('Masukkan kode lokasi, misalnya LOC-001.')
      return
    }
    await applyQrCode(raw, 'Kode lokasi tidak ditemukan di master lokasi SukaKetemu.')
  }

  const handleScanImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const decodedText = await scanFile(file)
      await applyQrCode(decodedText, 'Gambar QR tidak dikenali sebagai QR lokasi SukaKetemu.')
    } catch {
      setError('Tidak dapat membaca kode QR dari gambar. Pastikan gambar jelas atau ketik kode manual.')
    }
  }

  const cameraHidden =
    cameraStatus === 'unavailable' ||
    cameraStatus === 'denied' ||
    cameraStatus === 'policy-blocked'

  return (
    <div
      onMouseDown={handleBackdropMouseDown}
      className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Scan QR Lokasi"
    >
      <div
        ref={containerRef}
        className="w-full max-w-md sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl p-5 max-h-[92vh] overflow-y-auto overscroll-contain flex flex-col gap-4 text-left shadow-lg border border-slate-100"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#E4F1E8] text-[#155E38] flex items-center justify-center">
              <Camera className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#14261B]">Scan QR Lokasi</h2>
              <p className="text-xs text-[#44574B]">
                Gunakan kamera, unggah gambar QR, atau ketik kode lokasi
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#44574B] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
            aria-label="Tutup scanner"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div
          className={`relative w-full max-w-[300px] sm:max-w-[320px] aspect-square mx-auto rounded-2xl overflow-hidden border border-slate-200 bg-slate-950 ${
            cameraHidden ? 'hidden' : 'block'
          }`}
        >
          <div
            id={scannerId}
            className="w-full h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover [&_#qr-shaded-region]:!hidden"
          />

          {cameraStatus === 'ready' && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div
                className="relative w-48 h-48 rounded-2xl border border-white/25"
                style={{ boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.45)' }}
              >
                <div className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-[2.5px] border-l-[2.5px] border-white rounded-tl-xl" />
                <div className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-[2.5px] border-r-[2.5px] border-white rounded-tr-xl" />
                <div className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-[2.5px] border-l-[2.5px] border-white rounded-bl-xl" />
                <div className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-[2.5px] border-r-[2.5px] border-white rounded-br-xl" />
              </div>
            </div>
          )}
        </div>

        {cameraHidden && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed flex flex-col gap-2.5">
            <span>
              {cameraStatus === 'policy-blocked'
                ? 'Akses kamera diblokir oleh kebijakan portal domain. Gunakan Scan dari Gambar QR atau ketik kode lokasi manual di bawah.'
                : cameraStatus === 'denied'
                  ? 'Izin kamera belum diaktifkan. Izinkan akses kamera pada browser atau gunakan input manual/gambar QR.'
                  : 'Kamera perangkat tidak terdeteksi. Pastikan akses HTTPS aktif atau gunakan input manual/gambar QR.'}
            </span>
            {cameraStatus !== 'policy-blocked' && (
              <button
                type="button"
                onClick={() => void requestCamera()}
                className="self-start min-h-[44px] px-3.5 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{cameraStatus === 'denied' ? 'Izinkan Kamera' : 'Coba Aktifkan Kamera'}</span>
              </button>
            )}
          </div>
        )}

        <div className="flex flex-col gap-3 pt-1">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleScanImageFile}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[44px] py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#14261B] flex items-center justify-center gap-2 transition-colors"
          >
            <Upload className="w-4 h-4 text-[#155E38]" aria-hidden="true" />
            <span>Scan dari Gambar QR</span>
          </button>

          <form onSubmit={handleManualSubmit} className="flex flex-col gap-2">
            <label htmlFor="manual-loc-code" className="text-xs font-bold text-[#14261B] flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
              <span>Input Kode Lokasi Manual</span>
            </label>
            <div className="flex gap-2">
              <input
                id="manual-loc-code"
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Contoh: LOC-001"
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#14261B] focus:outline-none focus:border-[#155E38] focus:ring-1 focus:ring-[#155E38]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-1"
              >
                Pakai
              </button>
            </div>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {CAMPUS_LOCATIONS.slice(0, 4).map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => onScanSuccess(loc)}
                className="min-h-[44px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-[#E4F1E8] text-xs font-medium text-[#44574B] hover:text-[#0F4A2C] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                {loc.id} &bull; {loc.ruangan}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-xl bg-red-50 text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </div>
  )
}
