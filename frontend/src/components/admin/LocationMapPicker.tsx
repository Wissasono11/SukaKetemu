import React, { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const FST_CENTER = { lat: -7.78455, lng: 110.3944 }

export interface MapCoordinates {
  lat: number
  lng: number
}

interface LocationMapPickerProps {
  value: MapCoordinates | null
  onChange: (coords: MapCoordinates | null) => void
  className?: string
}

/**
 * Peta klik Leaflet untuk memilih koordinat latitude/longitude titik ruangan atau pos.
 */
export const LocationMapPicker: React.FC<LocationMapPickerProps> = ({
  value,
  onChange,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.CircleMarker | null>(null)
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const map = L.map(el, {
      center: [FST_CENTER.lat, FST_CENTER.lng],
      zoom: 18,
      maxZoom: 19,
      minZoom: 16,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)

    map.on('click', (e: L.LeafletMouseEvent) => {
      onChangeRef.current({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      })
    })

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => map.invalidateSize({ animate: false }))
        : null
    resizeObserver?.observe(el)

    mapRef.current = map

    return () => {
      resizeObserver?.disconnect()
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (!value) {
      markerRef.current?.remove()
      markerRef.current = null
      return
    }

    if (markerRef.current) {
      markerRef.current.setLatLng([value.lat, value.lng])
    } else {
      markerRef.current = L.circleMarker([value.lat, value.lng], {
        radius: 8,
        color: '#ffffff',
        weight: 2,
        fillColor: '#155E38',
        fillOpacity: 1,
      }).addTo(map)
    }
    map.panTo([value.lat, value.lng], { animate: true })
  }, [value])

  return (
    <div
      ref={containerRef}
      className={`h-64 sm:h-72 w-full rounded-xl border border-slate-200 overflow-hidden z-0 bg-slate-100 ${className}`}
      aria-label="Peta pemilih koordinat lokasi"
    />
  )
}
