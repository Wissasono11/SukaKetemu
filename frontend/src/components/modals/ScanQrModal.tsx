import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  X,
  Flashlight,
  ShieldCheck,
  MapPin,
  Clock,
  UserCheck,
  PackageOpen,
  ArrowRight,
  RefreshCw,
  Camera,
  CheckCircle2,
  Loader2,
  Keyboard,
} from 'lucide-react'
import type { PosSatpamInfo } from '../../types/lostFound'
import { POS_SATPAM_LIST } from '../../data/mockItems'
import { fetchSecurityPosts, normalizeQrToken, resolveLocationByQr } from '../../services/locationService'
import { fetchPublicReports } from '../../services/reportService'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import { useQrCameraScanner } from '../../hooks/useQrCameraScanner'

interface ScanQrModalProps {
  isOpen: boolean
  onClose: () => void
  onTitipBarang?: (posName: string) => void
  onFilterByPos?: (posName: string) => void
}

export const ScanQrModal: React.FC<ScanQrModalProps> = ({
  isOpen,
  onClose,
  onTitipBarang,
  onFilterByPos,
}) => {
  const [isScanning, setIsScanning] = useState(true)
  const [flashlightOn, setFlashlightOn] = useState(false)
  const [scannedPos, setScannedPos] = useState<PosSatpamInfo | null>(null)
  const [scanProgress, setScanProgress] = useState(false)
  const [manualCode, setManualCode] = useState('')
  const [scanError, setScanError] = useState<string | null>(null)
  const [posList, setPosList] = useState<PosSatpamInfo[]>(POS_SATPAM_LIST)
  const isResolvingRef = useRef(false)
  const selectTimerRef = useRef<number | null>(null)
  const { containerRef, handleBackdropMouseDown } = useDialogA11y(isOpen, onClose)

  useEffect(() => {
    let active = true
    void Promise.all([fetchSecurityPosts(), fetchPublicReports()]).then(([loaded, reports]) => {
      if (!active || loaded.length === 0) return
      const countsByPos: Record<string, number> = {}
      for (const item of reports) {
        if (item.posId) countsByPos[item.posId] = (countsByPos[item.posId] || 0) + 1
      }
      setPosList(
        loaded.map((pos) => ({
          ...pos,
          storedItemsCount: countsByPos[pos.id] ?? pos.storedItemsCount,
        }))
      )
    })
    return () => {
      active = false
      if (selectTimerRef.current !== null) window.clearTimeout(selectTimerRef.current)
    }
  }, [])

  const selectPos = useCallback((pos: PosSatpamInfo) => {
    setScanError(null)
    setScanProgress(true)
    if (selectTimerRef.current !== null) window.clearTimeout(selectTimerRef.current)
    selectTimerRef.current = window.setTimeout(() => {
      selectTimerRef.current = null
      setScanProgress(false)
      setIsScanning(false)
      setScannedPos(pos)
    }, 350)
  }, [])

  const parseQrText = useCallback(
    async (text: string): Promise<PosSatpamInfo | null> => {
      const token = normalizeQrToken(text)
      const q = token.toLowerCase()
      const localMatch =
        posList.find((p) => p.id.toLowerCase() === q || p.code.toLowerCase() === q) ?? null
      if (localMatch) return localMatch

      const resolved = await resolveLocationByQr(token)
      if (!resolved || !resolved.isSecurity) return null
      return (
        posList.find((p) => p.id === resolved.roomId || p.code.toLowerCase() === q) ?? {
          id: resolved.roomId ?? resolved.id,
          name: resolved.ruangan,
          code: resolved.id,
          location: `${resolved.lantai}, ${resolved.gedung}`,
          officer: 'Petugas Pos Satpam',
          shift: 'Shift Operasional',
          storedItemsCount: 0,
          operatingHours: '07.00 - 21.00 WIB',
        }
      )
    },
    [posList]
  )

  const handleDecode = useCallback(
    async (text: string) => {
      if (isResolvingRef.current) return false
      isResolvingRef.current = true
      try {
        const matched = await parseQrText(text)
        if (!matched) {
          setScanError('QR tidak dikenali sebagai checkpoint Pos Satpam resmi SukaKetemu.')
          return false
        }
        selectPos(matched)
        return true
      } finally {
        isResolvingRef.current = false
      }
    },
    [parseQrText, selectPos]
  )

  const { scannerId, cameraStatus, requestCamera } = useQrCameraScanner({
    enabled: isOpen && isScanning,
    onDecode: handleDecode,
  })

  if (!isOpen) return null

  const toggleTorch = async () => {
    const next = !flashlightOn
    setFlashlightOn(next)
    const videoEl = document.querySelector<HTMLVideoElement>(`#${scannerId} video`)
    const stream = videoEl?.srcObject as MediaStream | null
    const track = stream?.getVideoTracks?.()[0]
    if (!track) return
    try {
      // @ts-expect-error torch constraint
      await track.applyConstraints({ advanced: [{ torch: next }] })
    } catch {
      // Torch constraint not supported by this camera
    }
  }

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!manualCode.trim()) {
      setScanError('Masukkan kode checkpoint pos, misalnya LOC-002 atau QR-FST-01.')
      return
    }
    const matched = await parseQrText(manualCode)
    if (!matched) {
      setScanError('Kode pos tidak ditemukan di master Pos Satpam SukaKetemu.')
      return
    }
    void selectPos(matched)
  }

  const isCameraReady = cameraStatus === 'ready'

  return (
    <div
      onMouseDown={handleBackdropMouseDown}
      className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Scan QR Pos Satpam"
    >
      <div
        ref={containerRef}
        className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md sm:max-w-lg w-full max-h-[92vh] overflow-y-auto overscroll-contain p-5 shadow-lg border border-slate-100 flex flex-col gap-4 animate-in slide-in-from-bottom-8 sm:zoom-in-95 duration-200 text-left"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#E4F1E8] text-[#155E38] flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#14261B]">Scan QR Pos Satpam</h3>
              <p className="text-xs text-[#44574B]">Verifikasi checkpoint resmi FST UIN</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {isScanning && isCameraReady && (
              <button
                type="button"
                onClick={toggleTorch}
                title="Lampu Senter"
                aria-label="Toggle Lampu Senter"
                className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                  flashlightOn
                    ? 'bg-[#FEF3C7] text-[#92400E] ring-2 ring-[#C59B27]'
                    : 'bg-slate-100 text-[#44574B] hover:bg-slate-200'
                }`}
              >
                <Flashlight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Scanner"
              className="min-w-[44px] min-h-[44px] -mr-2 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#44574B] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {isScanning ? (
          <div className="flex flex-col gap-4">
            {/* Viewfinder Box */}
            <div className="relative w-full max-w-[300px] sm:max-w-[320px] aspect-square mx-auto rounded-2xl bg-slate-950 overflow-hidden flex flex-col items-center justify-center border border-slate-800 shadow-inner">
              <div
                id={scannerId}
                className="w-full h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover [&_#qr-shaded-region]:!hidden"
              />

              {!isCameraReady && (
                <div className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center gap-2 text-center p-5">
                  <div className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center text-white/80">
                    <Camera className={`w-5 h-5 ${cameraStatus === 'loading' ? 'motion-safe:animate-pulse' : ''}`} aria-hidden="true" />
                  </div>
                  <span className="text-xs font-semibold text-neutral-200">
                    {cameraStatus === 'loading'
                      ? 'Menghubungkan Sensor Kamera...'
                      : cameraStatus === 'policy-blocked'
                        ? 'Kamera diblokir oleh kebijakan portal'
                        : cameraStatus === 'denied'
                          ? 'Izin kamera belum diaktifkan'
                          : 'Kamera tidak tersedia di perangkat ini'}
                  </span>
                  <span className="text-xs text-neutral-400 max-w-xs">
                    {cameraStatus === 'loading'
                      ? 'Izinkan akses kamera pada popup browser jika diminta, lalu arahkan ke QR pos.'
                      : cameraStatus === 'policy-blocked'
                        ? 'Kebijakan header domain saat ini menutup akses kamera. Gunakan input kode checkpoint atau pilih Pos Satpam di bawah.'
                        : cameraStatus === 'denied'
                          ? 'Izinkan akses kamera pada browser (ikon gembok/kamera di address bar), lalu tekan coba lagi.'
                          : 'Pastikan situs dibuka lewat HTTPS dan kamera tidak dipakai aplikasi lain.'}
                  </span>
                  {cameraStatus !== 'loading' && cameraStatus !== 'policy-blocked' && (
                    <button
                      type="button"
                      onClick={() => void requestCamera()}
                      className="mt-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{cameraStatus === 'denied' ? 'Izinkan Kamera' : 'Coba Aktifkan Kamera'}</span>
                    </button>
                  )}
                </div>
              )}

              {isCameraReady && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div
                    className="relative w-48 h-48 rounded-2xl border border-white/20 transition-all"
                    style={{ boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.45)' }}
                  >
                    <div className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-[2.5px] border-l-[2.5px] border-white rounded-tl-xl" />
                    <div className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-[2.5px] border-r-[2.5px] border-white rounded-tr-xl" />
                    <div className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-[2.5px] border-l-[2.5px] border-white rounded-bl-xl" />
                    <div className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-[2.5px] border-r-[2.5px] border-white rounded-br-xl" />

                    {scanProgress && (
                      <div className="absolute inset-0 rounded-2xl bg-[#155E38]/20 border-2 border-[#155E38]" />
                    )}
                  </div>
                </div>
              )}

              {flashlightOn && isCameraReady && (
                <div className="absolute inset-0 bg-amber-400/10 pointer-events-none" />
              )}

              {isCameraReady && (
                <div className="absolute bottom-3 inset-x-0 flex justify-center z-10 pointer-events-none px-4">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/65 backdrop-blur-md text-white/95 text-xs font-medium border border-white/10 shadow-sm">
                    {scanProgress ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4ADE80]" />
                        <span>Memverifikasi QR Checkpoint...</span>
                      </>
                    ) : (
                      <span>Posisikan stiker QR di dalam bingkai</span>
                    )}
                  </span>
                </div>
              )}
            </div>

            {scanError && (
              <div
                role="alert"
                className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-[#B3261E]"
              >
                {scanError}
              </div>
            )}

            {/* Input Kode Checkpoint Manual */}
            <form onSubmit={handleManualSubmit} className="flex flex-col gap-1.5">
              <label
                htmlFor="manual-pos-code"
                className="text-xs font-bold text-[#14261B] flex items-center gap-1.5"
              >
                <Keyboard className="w-3.5 h-3.5 text-[#155E38]" />
                <span>Input Kode Checkpoint Pos</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="manual-pos-code"
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Contoh: POS-FST-01"
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#14261B] focus:outline-none focus:border-[#155E38] focus:ring-1 focus:ring-[#155E38]"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-1"
                >
                  Cek Pos
                </button>
              </div>
            </form>

            {/* Pilih Pos Satpam Manual */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-bold text-[#14261B]">Pilih Pos Satpam Manual:</span>
              <div className="grid grid-cols-1 gap-2">
                {posList.map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => selectPos(pos)}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-[#E4F1E8] hover:border-[#155E38]/40 transition-all text-left flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#155E38] shadow-2xs group-hover:bg-[#155E38] group-hover:text-white transition-colors shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-bold text-[#14261B] group-hover:text-[#0F4A2C] truncate">
                          {pos.name}
                        </span>
                        <span className="text-xs text-[#44574B] truncate">{pos.location}</span>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#155E38] bg-white px-2.5 py-0.5 rounded-full border border-slate-200 shrink-0">
                      {pos.code}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          scannedPos && (
            <div className="flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#E4F1E8] border border-[#155E38]/20 text-[#0F4A2C]">
                <CheckCircle2 className="w-4 h-4 text-[#155E38] flex-shrink-0" />
                <span className="text-xs font-bold">QR Checkpoint Terverifikasi Resmi ({scannedPos.code})</span>
              </div>

              {/* Pos Details */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#155E38] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                    <ShieldCheck className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[#14261B]">{scannedPos.name}</h4>
                    <p className="text-xs text-[#44574B] flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-[#155E38] flex-shrink-0" />
                      <span>{scannedPos.location}</span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80 text-xs text-[#44574B]">
                  <div className="flex items-center gap-1.5 truncate">
                    <UserCheck className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                    <span className="truncate"><strong>Jaga:</strong> {scannedPos.officer}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                    <span>{scannedPos.operatingHours}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-slate-200/70 text-xs">
                  <span className="text-[#44574B] flex items-center gap-1.5">
                    <PackageOpen className="w-4 h-4 text-[#C59B27]" />
                    Barang Tersimpan di Pos:
                  </span>
                  <span className="font-bold text-[#0F4A2C] bg-[#E4F1E8] px-2 py-0.5 rounded-full">
                    {scannedPos.storedItemsCount} Barang Aktif
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onTitipBarang?.(scannedPos.name)
                  }}
                  className="w-full py-3.5 px-4 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all"
                >
                  <span>Serahkan Barang ke Pos Ini</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      onFilterByPos?.(scannedPos.name)
                    }}
                    className="flex-1 min-h-[44px] py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#14261B] transition-colors flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
                  >
                    <PackageOpen className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
                    <span>Cek Barang di Pos</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsScanning(true)
                      setScannedPos(null)
                      setScanProgress(false)
                    }}
                    className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#44574B] flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Scan Ulang</span>
                  </button>
                </div>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  )
}
