import React from 'react'
import { Wifi, WifiOff, RefreshCw } from 'lucide-react'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'

export const OfflineStatusBanner: React.FC = () => {
  const { isOnline, pendingCount, isSyncing, triggerSync } = useOnlineStatus()

  if (isOnline && pendingCount === 0) {
    return null
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`w-full px-4 sm:px-6 lg:px-8 py-2 text-xs transition-all ${
        !isOnline
          ? 'bg-[#FEF3C7] text-[#92400E] border-b border-[#FCD34D]'
          : 'bg-[#E4F1E8] text-[#0F4A2C] border-b border-[#C8E6D3]'
      }`}
    >
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        {!isOnline ? (
          <WifiOff className="w-4 h-4 text-[#D97706] flex-shrink-0" aria-hidden="true" />
        ) : (
          <Wifi className="w-4 h-4 text-[#155E38] flex-shrink-0" aria-hidden="true" />
        )}
        <div className="flex flex-col text-left">
          <span className="font-bold leading-tight">
            {!isOnline ? 'Mode Luring (Offline)' : 'Koneksi Pulih'}
          </span>
          <span className="text-xs opacity-90 leading-tight">
            {!isOnline
              ? pendingCount > 0
                ? `${pendingCount} laporan tersimpan di perangkat & otomatis terkirim saat online.`
                : 'Laporan Anda akan aman tersimpan di perangkat (IndexedDB).'
              : `${pendingCount} laporan dalam antrean siap disinkronisasi.`}
          </span>
        </div>
      </div>

      {isOnline && pendingCount > 0 && (
        <button
          type="button"
          disabled={isSyncing}
          onClick={triggerSync}
          className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#155E38] text-white text-xs font-bold hover:bg-[#0F4A2C] active:scale-95 transition-all flex items-center gap-1.5 flex-shrink-0 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>{isSyncing ? 'Sinkron...' : 'Kirim'}</span>
        </button>
      )}
      </div>
    </div>
  )
}
