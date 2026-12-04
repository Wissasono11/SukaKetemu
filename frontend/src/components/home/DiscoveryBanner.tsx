import React from 'react'
import { X } from 'lucide-react'

interface DiscoveryBannerProps {
  onDismiss?: () => void
}

export const DiscoveryBanner: React.FC<DiscoveryBannerProps> = ({
  onDismiss,
}) => {
  return (
    <section className="w-full lg:hidden">
      <div className="relative overflow-hidden rounded-2xl bg-[#0F4A2C] p-4 text-white shadow-sm flex flex-col justify-between gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1 flex-1 text-left">
            <h2 className="text-sm font-bold text-white tracking-tight leading-snug">
              Lacak Titik Keberadaan Barang
            </h2>
            <p className="text-xs text-[#E4F1E8] leading-relaxed">
              Cek apakah barang dititipkan di Pos Satpam atau masih dibawa penemu di gedung kampus.
            </p>
          </div>

          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Tutup Banner"
              className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors flex-shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
