import React, { useState } from 'react'
import {
  Shield,
  MapPin,
  Clock,
  UserCheck,
  Phone,
  QrCode,
  PackageCheck,
  Shapes,
} from 'lucide-react'
import type { PosSatpamInfo, LostFoundItem } from '../../types/lostFound'

interface PosSatpamCardProps {
  pos: PosSatpamInfo
  storedItems: LostFoundItem[]
  isSelected: boolean
  onFilterByPos: (posId: string) => void
  onScanQr: () => void
}

export const PosSatpamCard: React.FC<PosSatpamCardProps> = ({
  pos,
  storedItems,
  isSelected,
  onFilterByPos,
  onScanQr,
}) => {
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({})
  const is24Hours = pos.operatingHours.includes('24')

  return (
    <article
      id={`pos-card-${pos.id}`}
      className={`rounded-2xl border transition-all duration-200 bg-white shadow-xs flex flex-col overflow-hidden text-left ${
        isSelected
          ? 'border-[#155E38] ring-2 ring-[#155E38]/20'
          : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      {/* Header Region */}
      <header className="p-4 pb-3 flex items-start justify-between border-b border-slate-100 bg-slate-50/60">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#E4F1E8] text-[#155E38] flex items-center justify-center flex-shrink-0 mt-0.5">
            <Shield className="w-4 h-4 text-[#155E38]" />
          </div>
          <div className="flex flex-col">
            <h4 className="text-xs font-bold text-[#14261B] leading-tight">
              {pos.name}
            </h4>
            <span className="text-[11px] text-slate-500 mt-0.5">
              Kode Pos: <span className="font-mono font-medium text-slate-700">{pos.code}</span>
            </span>
          </div>
        </div>

        <span
          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
            is24Hours
              ? 'bg-[#E4F1E8] text-[#0F4A2C] border border-[#155E38]/20'
              : 'bg-slate-100 text-slate-700 border border-slate-200'
          }`}
        >
          {pos.operatingHours}
        </span>
      </header>

      {/* Content Region */}
      <div className="p-4 flex flex-col gap-3">
        {/* Info Lokasi & Petugas */}
        <div className="flex flex-col gap-1.5 text-xs">
          <div className="flex items-start gap-2 text-[#44574B]">
            <MapPin className="w-3.5 h-3.5 text-[#155E38] flex-shrink-0 mt-0.5" />
            <span className="text-[11px] font-medium leading-relaxed">
              {pos.location}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[#44574B]">
            <UserCheck className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
            <span className="text-[11px]">
              Petugas Jaga: <strong>{pos.officer}</strong> ({pos.shift.split('(')[0].trim()})
            </span>
          </div>

          <div className="flex items-center gap-2 text-[#44574B]">
            <Clock className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
            <span className="text-[11px]">
              Jadwal Layanan: <strong>{pos.operatingHours}</strong>
            </span>
          </div>
        </div>

        {/* Live Stored Items Preview */}
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#14261B] flex items-center gap-1.5">
              <PackageCheck className="w-3.5 h-3.5 text-[#155E38]" />
              {storedItems.length} Barang Diamankan di Pos Ini
            </span>
            <span className="text-[10px] text-slate-500">
              Inventaris Aktif
            </span>
          </div>

          {storedItems.length > 0 ? (
            <div className="flex items-center gap-2 pt-0.5">
              <div className="flex -space-x-2 overflow-hidden flex-shrink-0">
                {storedItems.slice(0, 3).map((item) => {
                  const showFallback = !item.imageUrl || failedUrls[item.imageUrl]
                  return showFallback ? (
                    <span
                      key={item.id}
                      title={item.title}
                      className="inline-flex w-8 h-8 rounded-full ring-2 ring-white bg-slate-200 border border-slate-200 items-center justify-center text-slate-600"
                    >
                      <Shapes className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  ) : (
                    <img
                      key={item.id}
                      src={item.imageUrl}
                      alt={item.title}
                      title={item.title}
                      width={32}
                      height={32}
                      onError={() =>
                        setFailedUrls((prev) => ({ ...prev, [item.imageUrl]: true }))
                      }
                      className="inline-block w-8 h-8 rounded-full ring-2 ring-white object-cover border border-slate-200 bg-slate-100"
                    />
                  )
                })}
              </div>
              <span className="text-[11px] text-[#44574B] truncate">
                {storedItems.slice(0, 2).map((i) => i.title.split(' ')[0]).join(', ')}
                {storedItems.length > 2 ? `, +${storedItems.length - 2} lainnya` : ''}
              </span>
            </div>
          ) : (
            <span className="text-[11px] text-[#44574B] italic">
              Tidak ada barang yang sedang dititipkan di pos ini.
            </span>
          )}
        </div>
      </div>

      {/* Footer Region: Action Buttons */}
      <footer className="p-4 pt-0 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onFilterByPos(pos.id)}
          className="py-2.5 px-3 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] active:scale-[0.98] text-white text-xs font-bold flex items-center justify-center transition-all min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-1"
        >
          Lihat {storedItems.length} Barang di Sini
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onScanQr}
            className="flex-1 py-2.5 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-[0.98] text-[#14261B] text-xs font-semibold flex items-center justify-center gap-1.5 transition-all min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
          >
            <QrCode className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
            <span>Scan QR Pos</span>
          </button>

          <a
            href="tel:+62274512474"
            className="w-11 h-11 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 hover:text-[#155E38] active:scale-[0.98] transition-all flex-shrink-0 min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
            title={`Hubungi Petugas di ${pos.name}`}
            aria-label={`Hubungi Petugas di ${pos.name}`}
          >
            <Phone className="w-4 h-4 text-slate-600" aria-hidden="true" />
          </a>
        </div>
      </footer>
    </article>
  )
}
export default PosSatpamCard
