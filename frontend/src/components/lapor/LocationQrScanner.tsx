import React, { useEffect, useId, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { Camera, X, AlertCircle, Upload, Keyboard } from 'lucide-react'
import { CAMPUS_LOCATIONS } from '../../data/locations'
import { resolveLocationByQr, type LocationOption } from '../../services/locationService'
import { useDialogA11y } from '../../hooks/useDialogA11y'

// Mengantrekan proses kamera agar tidak berjalan bersamaan
let scannerQueue: Promise<void> = Promise.resolve()

type CameraStatus = 'loading' | 'ready' | 'unavailable' | 'denied'

interface LocationQrScannerProps {
  onScanSuccess: (location: LocationOption) => void
  onClose: () => void
}

export const LocationQrScanner: React.FC<LocationQrScannerProps> = ({
  onScanSuccess,
  onClose,
}) => {
  const scannerId = useId().replace(/:/g, '')
  const [error, setError] = useState('')
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('loading')
  const [manualCode, setManualCode] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const scannerInstanceRef = useRef<Html5Qrcode | null>(null)
  const { containerRef, handleBackdropMouseDown } = useDialogA11y(true, onClose)

  useEffect(() => {
    let cancelled = false
    let handled = false
    let scanner: Html5Qrcode | null = null

    const startScanner = async () => {
      if (cancelled) return

      scanner = new Html5Qrcode(scannerId)
      scannerInstanceRef.current = scanner

      try {
        const cameras = await Html5Qrcode.getCameras().catch(() => [])
        if (cancelled) return

        if (cameras.length === 0) {
          setCameraStatus('unavailable')
          return
        }

        const preferredCamera =
          cameras.find((cam) => /back|rear|environment/i.test(cam.label)) ?? cameras[0]

        await scanner.start(
          preferredCamera.id,
          {
            fps: 10,
            qrbox: { width: 220, height: 220 },
            aspectRatio: 1,
          },
          (decodedText) => {
            if (cancelled || handled) return

            handled = true
            void resolveLocationByQr(decodedText).then((location) => {
              if (cancelled) return
              if (!location) {
                handled = false
                setError('QR tidak dikenali sebagai QR lokasi SukaKetemu.')
                return
              }
              setError('')
              onScanSuccess(location)
            })
          },
          () => {
            // Abaikan kegagalan pembacaan per frame.
          }
        )

        if (cancelled && scanner.isScanning) {
          await scanner.stop()
          scanner.clear()
        } else if (!cancelled) {
          setCameraStatus('ready')
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err)
          const isDenied = /NotAllowedError|Permission|denied/i.test(msg)
          setCameraStatus(isDenied ? 'denied' : 'unavailable')
        }
      }
    }

    const startTask = scannerQueue.then(startScanner)
    scannerQueue = startTask.catch(() => undefined)

    return () => {
      cancelled = true

      const cleanupTask = scannerQueue.then(async () => {
        if (!scanner) return

        try {
          if (scanner.isScanning) {
            await scanner.stop()
          }

          scanner.clear()
        } catch (err) {
          console.error('Scanner cleanup error:', err)
        } finally {
          if (scannerInstanceRef.current === scanner) {
            scannerInstanceRef.current = null
          }
        }
      })

      scannerQueue = cleanupTask.catch(() => undefined)
    }
  }, [scannerId, onScanSuccess])

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const raw = manualCode.trim().toUpperCase()
    if (!raw) {
      setError('Masukkan kode lokasi, misalnya LOC-001.')
      return
    }
    const location = await resolveLocationByQr(raw)
    if (!location) {
      setError('Kode lokasi tidak ditemukan di master lokasi SukaKetemu.')
      return
    }
    setError('')
    onScanSuccess(location)
  }

  const handleScanImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    try {
      const targetScanner = scannerInstanceRef.current ?? new Html5Qrcode(scannerId)
      const decodedText = await targetScanner.scanFile(file, false)
      const location = await resolveLocationByQr(decodedText)
      if (!location) {
        setError('Gambar QR tidak dikenali sebagai QR lokasi SukaKetemu.')
        return
      }
      setError('')
      onScanSuccess(location)
    } catch {
      setError('Tidak dapat membaca kode QR dari gambar tersebut. Pastikan gambar jelas atau masukkan kode secara manual.')
    }
  }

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
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#14261B]">
                Scan QR Lokasi
              </h2>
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

        {/* Camera container */}
        <div
          className={`rounded-xl overflow-hidden border border-slate-200 bg-slate-950 ${
            cameraStatus === 'unavailable' || cameraStatus === 'denied' ? 'hidden' : 'block'
          }`}
        >
          <div id={scannerId} className="w-full min-h-[220px]" />
        </div>

        {(cameraStatus === 'unavailable' || cameraStatus === 'denied') && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
            {cameraStatus === 'denied'
              ? 'Izin kamera ditolak oleh browser. Anda tetap dapat memilih lokasi lewat input kode manual atau unggah gambar QR di bawah.'
              : 'Kamera perangkat tidak terdeteksi. Gunakan input kode lokasi manual atau unggah gambar QR di bawah.'}
          </div>
        )}

        {/* Upload Gambar QR + Input Kode Manual */}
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
            className="w-full py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#14261B] flex items-center justify-center gap-2 transition-colors"
          >
            <Upload className="w-4 h-4 text-[#155E38]" />
            <span>Scan dari Gambar QR</span>
          </button>

          <form onSubmit={handleManualSubmit} className="flex flex-col gap-2">
            <label htmlFor="manual-loc-code" className="text-xs font-bold text-[#14261B] flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5 text-[#155E38]" />
              <span>Input Kode Lokasi Manual</span>
            </label>
            <div className="flex gap-2">
              <input
                id="manual-loc-code"
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Contoh: LOC-001"
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#14261B] focus:outline-none focus:border-[#155E38] focus:ring-1 focus:ring-[#155E38]"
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
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </div>
  )
}
