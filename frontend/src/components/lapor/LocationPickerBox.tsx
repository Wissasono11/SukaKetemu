import React, { useCallback, useEffect, useRef, useState, lazy, Suspense } from 'react'
import { MapPin, Scan, CheckCircle2, Loader2 } from 'lucide-react'
import { CAMPUS_LOCATIONS } from '../../data/locations'
import { fetchLocationsHierarchy, type LocationOption } from '../../services/locationService'

const LocationQrScanner = lazy(() =>
  import('./LocationQrScanner').then((m) => ({ default: m.LocationQrScanner }))
)

interface LocationPickerBoxProps {
  isFound: boolean
  gedung: string
  onGedungChange: (val: string) => void
  lantai: string
  onLantaiChange: (val: string) => void
  ruangan: string
  onRuanganChange: (val: string) => void
  onRoomIdChange?: (roomId: string | undefined) => void
  onQrCheckpointChange?: (code: string | undefined) => void
}

export const LocationPickerBox: React.FC<LocationPickerBoxProps> = ({
  isFound,
  gedung,
  onGedungChange,
  lantai,
  onLantaiChange,
  ruangan,
  onRuanganChange,
  onRoomIdChange,
  onQrCheckpointChange,
}) => {
  const [locations, setLocations] = useState<LocationOption[]>(CAMPUS_LOCATIONS)
  const [showLocationPicker, setShowLocationPicker] = useState(false)
  const [showQrScanner, setShowQrScanner] = useState(false)

  // Notifikasi singkat setelah QR lokasi berhasil dipindai (hilang otomatis)
  const [scanNotice, setScanNotice] = useState('')
  const noticeTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    let active = true
    void fetchLocationsHierarchy().then((loaded) => {
      if (!active || loaded.length === 0) return
      setLocations(loaded)
    })
    return () => {
      active = false
      window.clearTimeout(noticeTimer.current)
    }
  }, [])

  useEffect(() => {
    const current = locations.find(
      (l) => l.gedung === gedung && l.lantai === lantai && l.ruangan === ruangan
    )
    if (current) {
      if (current.roomId) onRoomIdChange?.(current.roomId)
      return
    }
    const fallback =
      (isFound ? locations.find((l) => l.isSecurity) : undefined) ?? locations[0]
    if (fallback) {
      onGedungChange(fallback.gedung)
      onLantaiChange(fallback.lantai)
      onRuanganChange(fallback.ruangan)
      onRoomIdChange?.(fallback.roomId)
    }
  }, [
    locations,
    gedung,
    lantai,
    ruangan,
    isFound,
    onGedungChange,
    onLantaiChange,
    onRuanganChange,
    onRoomIdChange,
  ])

  const gedungOptions = [...new Set(locations.map((l) => l.gedung))]
  const lantaiOptions = [...new Set(locations.filter((l) => l.gedung === gedung).map((l) => l.lantai))]
  const ruanganOptions = locations
    .filter((l) => l.gedung === gedung && l.lantai === lantai)
    .map((l) => l.ruangan)

  const syncRoomId = (g: string, l: string, r: string) => {
    const matched = locations.find((loc) => loc.gedung === g && loc.lantai === l && loc.ruangan === r)
    onRoomIdChange?.(matched?.roomId)
  }

  // Ganti gedung -> lantai & ruangan ikut menyesuaikan ke pilihan pertama yang tersedia
  const handleGedungChange = (newGedung: string) => {
    const newLantai = locations.find((l) => l.gedung === newGedung)?.lantai ?? ''
    const newRuangan =
      locations.find((l) => l.gedung === newGedung && l.lantai === newLantai)?.ruangan ?? ''
    onGedungChange(newGedung)
    onLantaiChange(newLantai)
    onRuanganChange(newRuangan)
    syncRoomId(newGedung, newLantai, newRuangan)
    onQrCheckpointChange?.(undefined)
  }

  // Ganti lantai -> ruangan ikut menyesuaikan
  const handleLantaiChange = (newLantai: string) => {
    const newRuangan =
      locations.find((l) => l.gedung === gedung && l.lantai === newLantai)?.ruangan ?? ''
    onLantaiChange(newLantai)
    onRuanganChange(newRuangan)
    syncRoomId(gedung, newLantai, newRuangan)
    onQrCheckpointChange?.(undefined)
  }

  const handleRuanganChange = (newRuangan: string) => {
    onRuanganChange(newRuangan)
    syncRoomId(gedung, lantai, newRuangan)
    onQrCheckpointChange?.(undefined)
  }

  const handleLocationScan = useCallback(
    (location: LocationOption) => {
      onGedungChange(location.gedung)
      onLantaiChange(location.lantai)
      onRuanganChange(location.ruangan)
      onRoomIdChange?.(location.roomId)
      onQrCheckpointChange?.(location.id)
      setShowQrScanner(false)

      setScanNotice(`${location.ruangan}, ${location.gedung}, ${location.lantai}`)
      window.clearTimeout(noticeTimer.current)
      noticeTimer.current = window.setTimeout(() => setScanNotice(''), 3500)
    },
    [onGedungChange, onLantaiChange, onRuanganChange, onRoomIdChange, onQrCheckpointChange]
  )

  return (
    <div className="flex flex-col gap-2 p-3.5 rounded-2xl bg-white border border-slate-100 shadow-[0_2px_8px_rgba(20,38,27,0.03)]">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-[#14261B] flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-[#155E38]" />
          {isFound ? 'Lokasi Ditemukan' : 'Area Rute Terakhir'}
        </span>
        {isFound && (
          <button
            type="button"
            onClick={() => setShowQrScanner(true)}
            className="min-h-[44px] px-2 inline-flex items-center gap-1 rounded-lg text-[11px] font-bold text-[#155E38] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
          >
            <Scan className="w-3.5 h-3.5" aria-hidden="true" />
            Scan QR Checkpoint
          </button>
        )}
      </div>

      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-[10px] font-bold text-[#1B7A43] uppercase tracking-wider">
            Titik Kampus
          </span>
          <span className="text-xs font-bold text-[#14261B] mt-0.5">
            Gedung {gedung}, {lantai}, {ruangan}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowLocationPicker(!showLocationPicker)}
          className="min-h-[44px] px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#155E38] hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
        >
          {showLocationPicker ? 'Tutup' : 'Ubah'}
        </button>
      </div>

      {scanNotice && (
        <div
          role="status"
          className="flex items-center gap-2 p-2.5 rounded-xl bg-[#E4F1E8] text-[#0F4A2C] text-xs font-semibold animate-in fade-in slide-in-from-top-1 duration-200"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Lokasi terdeteksi: {scanNotice}</span>
        </div>
      )}

      {showLocationPicker && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 mt-1">
          {[
            { label: 'Gedung', val: gedung, set: handleGedungChange, list: gedungOptions },
            { label: 'Lantai', val: lantai, set: handleLantaiChange, list: lantaiOptions },
            { label: 'Ruangan', val: ruangan, set: handleRuanganChange, list: ruanganOptions },
          ].map(({ label, val, set, list }) => (
            <div key={label} className="flex flex-col min-w-0">
              <label className="text-[10px] font-bold text-[#44574B] mb-1">{label}</label>
              <select
                value={val}
                onChange={(e) => set(e.target.value)}
                className="w-full truncate bg-white text-xs font-semibold rounded-lg p-1.5 border border-slate-200"
              >
                {list.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {showQrScanner && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl p-6 flex flex-col items-center gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-[#155E38]" />
                <span className="text-xs font-semibold text-slate-600">Menyiapkan Kamera...</span>
              </div>
            </div>
          }
        >
          <LocationQrScanner
            onScanSuccess={handleLocationScan}
            onClose={() => setShowQrScanner(false)}
          />
        </Suspense>
      )}
    </div>
  )
}
