import React, { useState, useEffect, useRef, useMemo } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapPin, RotateCcw } from 'lucide-react'
import { INITIAL_ITEMS, POS_SATPAM_LIST } from '../../data/mockItems'
import type { LostFoundItem, PosSatpamInfo } from '../../types/lostFound'
import { MapSkeleton } from './MapSkeleton'

interface CampusMapTeaserProps {
  selectedPosId: string | null
  onSelectPos: (posId: string) => void
  posList?: PosSatpamInfo[]
  items?: LostFoundItem[]
}

interface CheckpointLocation {
  id: string
  name: string
  shortLabel: string
  floor: string
  officer: string
  lat: number
  lng: number
  itemsCount: number
}

const FST_CENTER = { lat: -7.78470, lng: 110.39430 }

function resolveCoordinates(pos: PosSatpamInfo, idx: number): { lat: number; lng: number } {
  if (typeof pos.lat === 'number' && typeof pos.lng === 'number') {
    return { lat: pos.lat, lng: pos.lng }
  }
  const key = `${pos.id} ${pos.code} ${pos.name}`.toLowerCase()
  if (key.includes('lab') || key.includes('03')) return { lat: -7.78482, lng: 110.39515 }
  if (key.includes('gerbang') || key.includes('barat') || key.includes('02')) {
    return { lat: -7.78415, lng: 110.39340 }
  }
  if (key.includes('lobby') || key.includes('fst') || key.includes('01')) {
    return { lat: -7.78458, lng: 110.39445 }
  }
  return { lat: FST_CENTER.lat + idx * 0.00018, lng: FST_CENTER.lng + idx * 0.00018 }
}

function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export const CampusMapTeaser: React.FC<CampusMapTeaserProps> = ({
  selectedPosId,
  onSelectPos,
  posList = POS_SATPAM_LIST,
  items = INITIAL_ITEMS,
}) => {
  const [isMapLoading, setIsMapLoading] = useState(true)
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const markersRef = useRef<{ [key: string]: L.Marker }>({})
  const initialSelectedPosRef = useRef(selectedPosId)
  const onSelectPosRef = useRef(onSelectPos)
  useEffect(() => {
    onSelectPosRef.current = onSelectPos
  }, [onSelectPos])

  const checkpoints: CheckpointLocation[] = useMemo(
    () =>
      posList.map((pos, idx) => {
        const coords = resolveCoordinates(pos, idx)
        const strippedName = pos.name.replace(/^Pos Satpam\s+/i, '').trim()
        return {
          id: pos.id,
          name: pos.name,
          shortLabel: strippedName || pos.name || pos.code,
          floor: pos.location,
          officer: pos.officer,
          lat: coords.lat,
          lng: coords.lng,
          itemsCount: items.filter((item) => item.posId === pos.id).length,
        }
      }),
    [posList, items]
  )

  const selectedPos = checkpoints.find((c) => c.id === selectedPosId)

  useEffect(() => {
    if (!mapContainerRef.current) return

    const map = L.map(mapContainerRef.current, {
      center: [FST_CENTER.lat, FST_CENTER.lng],
      zoom: 17,
      zoomControl: false,
      attributionControl: true,
      maxZoom: 19,
      minZoom: 16,
    })

    map.whenReady(() => {
      setTimeout(() => setIsMapLoading(false), 250)
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)

    L.control.zoom({ position: 'bottomright' }).addTo(map)
    mapInstanceRef.current = map

    checkpoints.forEach((cp) => {
      const isSelected = initialSelectedPosRef.current === cp.id
      const icon = L.divIcon({
        className: 'custom-checkpoint-pin',
        iconSize: [84, 46],
        iconAnchor: [42, 42],
        popupAnchor: [0, -38],
        html: `
          <div style="display:flex; flex-direction:column; align-items:center; cursor:pointer;">
            <div style="
              background: ${isSelected ? '#155E38' : '#ffffff'};
              color: ${isSelected ? '#ffffff' : '#14261B'};
              border: 1px solid ${isSelected ? '#C59B27' : '#E2E8F0'};
              padding: 2px 7px;
              border-radius: 9999px;
              font-size: 10px;
              font-weight: 700;
              box-shadow: 0 2px 5px rgba(0,0,0,0.12);
              white-space: nowrap;
              display: flex;
              align-items: center;
              gap: 4px;
            ">
              <span style="max-width:112px;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(cp.shortLabel)}</span>
              <span style="
                background: ${isSelected ? '#ffffff' : '#E2E8F0'};
                color: ${isSelected ? '#155E38' : '#334155'};
                padding: 1px 4px;
                border-radius: 9999px;
                font-size: 10px;
                font-weight: 800;
              ">${escapeHtml(cp.itemsCount)}</span>
            </div>
            <div style="
              width: 20px;
              height: 20px;
              border-radius: 50%;
              background: ${isSelected ? '#155E38' : '#ffffff'};
              border: 2px solid ${isSelected ? '#C59B27' : '#155E38'};
              box-shadow: 0 2px 4px rgba(0,0,0,0.15);
              display: flex;
              align-items: center;
              justify-content: center;
              margin-top: 2px;
            ">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="${isSelected ? '#ffffff' : '#155E38'}" stroke="${isSelected ? '#ffffff' : '#155E38'}" stroke-width="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              </svg>
            </div>
          </div>
        `,
      })

      const marker = L.marker([cp.lat, cp.lng], {
        icon,
        zIndexOffset: isSelected ? 500 : 0,
      }).addTo(map)

      const popupNode = document.createElement('div')
      popupNode.style.fontFamily = "'Plus Jakarta Sans', sans-serif"

      const titleEl = document.createElement('p')
      titleEl.style.cssText = 'font-size: 12px; font-weight: 800; color: #14261B; margin: 0 0 2px 0;'
      titleEl.textContent = cp.name

      const floorEl = document.createElement('p')
      floorEl.style.cssText = 'font-size: 11px; color: #44574B; margin: 0 0 6px 0;'
      floorEl.textContent = cp.floor

      const actionBtn = document.createElement('button')
      actionBtn.type = 'button'
      actionBtn.style.cssText =
        'width: 100%; background: #155E38; color: #fff; border: none; padding: 6px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; cursor: pointer;'
      actionBtn.textContent = `Lihat ${cp.itemsCount} Barang di Sini`
      actionBtn.onclick = () => {
        onSelectPosRef.current(cp.id)
        document.getElementById(`pos-card-${cp.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      }

      popupNode.append(titleEl, floorEl, actionBtn)
      marker.bindPopup(popupNode)

      marker.on('click', () => onSelectPosRef.current(cp.id))
      markersRef.current[cp.id] = marker
    })

    const containerEl = mapContainerRef.current
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false })
          })
        : null
    if (resizeObserver && containerEl) {
      resizeObserver.observe(containerEl)
    }

    return () => {
      resizeObserver?.disconnect()
      map.remove()
      mapInstanceRef.current = null
      markersRef.current = {}
    }
  }, [checkpoints])

  // Fly to selected pos on change
  useEffect(() => {
    if (mapInstanceRef.current && selectedPosId) {
      const target = checkpoints.find((c) => c.id === selectedPosId)
      if (target) {
        mapInstanceRef.current.flyTo([target.lat, target.lng], 18, { duration: 0.6 })
        markersRef.current[selectedPosId]?.openPopup()
      }
    }
  }, [selectedPosId, checkpoints])

  const handleSelectCheckpoint = (id: string) => {
    onSelectPos(id)
    const target = checkpoints.find((c) => c.id === id)
    if (target && mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([target.lat, target.lng], 18, { duration: 0.6 })
      markersRef.current[id]?.openPopup()
    }
  }

  return (
    <div className="w-full rounded-2xl bg-white border border-slate-200 shadow-xs p-4 flex flex-col gap-3 text-left">
      {/* Title & Quick Pill Selector */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#155E38]" />
            <h3 className="text-xs font-bold text-[#14261B]">
              Sebaran Pos Pengamanan Kampus
            </h3>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">
            UIN Sunan Kalijaga
          </span>
        </div>

        {/* Checkpoint Quick Selectors */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {checkpoints.map((cp) => {
            const isSelected = selectedPosId === cp.id
            return (
              <button
                key={cp.id}
                type="button"
                onClick={() => handleSelectCheckpoint(cp.id)}
                className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                  isSelected
                    ? 'bg-[#155E38] text-white shadow-2xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-[#44574B] border border-slate-200'
                }`}
              >
                <span>{cp.shortLabel}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {cp.itemsCount}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Real GIS Leaflet Viewport */}
      <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto lg:h-[440px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
        <div ref={mapContainerRef} className="w-full h-full z-10" />
        {isMapLoading && <MapSkeleton />}

        <button
          type="button"
          onClick={() => mapInstanceRef.current?.flyTo([FST_CENTER.lat, FST_CENTER.lng], 17, { duration: 0.6 })}
          className="absolute top-2.5 right-2.5 z-20 w-11 h-11 rounded-lg bg-white/95 border border-slate-200 text-slate-700 hover:text-[#155E38] flex items-center justify-center shadow-xs active:scale-95 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
          title="Pusatkan Peta Kampus"
          aria-label="Pusatkan Peta Kampus"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Active Pos Summary Callout */}
      {selectedPos && (
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
          <div className="flex flex-col">
            <span className="font-bold text-[#14261B]">{selectedPos.name}</span>
            <span className="text-[11px] text-[#44574B] mt-0.5">
              {selectedPos.floor} &bull; Petugas: {selectedPos.officer}
            </span>
          </div>

          <button
            type="button"
            onClick={() => document.getElementById(`pos-card-${selectedPos.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}
            className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#155E38] text-white text-xs font-bold hover:bg-[#0F4A2C] transition-colors whitespace-nowrap shadow-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-1"
          >
            Lihat Barang ({selectedPos.itemsCount})
          </button>
        </div>
      )}
    </div>
  )
}
export default CampusMapTeaser
