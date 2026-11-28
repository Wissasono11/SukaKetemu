import React from 'react'
import { FileSearch, Camera, QrCode, ShieldCheck } from 'lucide-react'

interface QuickActionsProps {
  onActionClick: (title: string) => void
}

const QUICK_ACTIONS = [
  {
    id: 'Lapor Barang Hilang',
    shortLabel: 'Lapor Hilang',
    desktopTitle: 'Lapor Hilang',
    desktopSub: 'Buat laporan kehilangan',
    icon: FileSearch,
    primary: true,
  },
  {
    id: 'Lapor Barang Temuan',
    shortLabel: 'Temuan',
    desktopTitle: 'Lapor Temuan',
    desktopSub: 'Unggah foto barang',
    icon: Camera,
    primary: false,
  },
  {
    id: 'Scan QR Pos Satpam',
    shortLabel: 'Scan QR',
    desktopTitle: 'Scan QR Pos',
    desktopSub: 'Cek titik checkpoint',
    icon: QrCode,
    primary: false,
  },
  {
    id: 'Cek Status Klaim',
    shortLabel: 'Cek Klaim',
    desktopTitle: 'Cek Klaim',
    desktopSub: 'Pantau tiket & OTP',
    icon: ShieldCheck,
    primary: false,
  },
] as const

export const QuickActions: React.FC<QuickActionsProps> = ({ onActionClick }) => {
  return (
    <section
      aria-label="Aksi Cepat Layanan"
      className="w-full h-full bg-white rounded-2xl border border-slate-200/90 p-3.5 sm:p-4 shadow-[0_2px_8px_rgba(20,38,27,0.03)] flex flex-col justify-between gap-3"
    >
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 className="text-xs font-bold text-[#14261B] tracking-tight">
          Aksi Cepat Layanan
        </h2>
        <span className="hidden sm:inline text-xs font-medium text-[#44574B]">
          Pelaporan &amp; verifikasi cepat
        </span>
      </div>

      <div className="grid grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2 sm:gap-2.5">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon
          return (
            <button
              key={action.id}
              type="button"
              onClick={() => onActionClick(action.id)}
              className={`group flex flex-col lg:flex-row items-center gap-1.5 lg:gap-2.5 rounded-xl py-1 lg:p-2.5 lg:border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2 active:scale-[0.98] ${
                action.primary
                  ? 'lg:bg-[#E4F1E8]/55 lg:border-[#155E38]/25 lg:hover:bg-[#E4F1E8]'
                  : 'lg:bg-slate-50/70 lg:border-slate-200/80 lg:hover:bg-white lg:hover:border-[#155E38]/30'
              }`}
            >
              <div
                className={`w-11 h-11 lg:w-10 lg:h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  action.primary
                    ? 'bg-[#155E38] text-white shadow-xs group-hover:bg-[#0F4A2C]'
                    : 'bg-slate-50 lg:bg-white border border-slate-200/80 text-[#155E38] group-hover:border-[#155E38]/30'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
              </div>

              {/* Mobile / Tablet label */}
              <span
                className={`lg:hidden text-xs text-center leading-tight ${
                  action.primary ? 'font-bold text-[#155E38]' : 'font-medium text-[#44574B]'
                }`}
              >
                {action.shortLabel}
              </span>

              {/* Desktop micro-tile label + sublabel */}
              <div className="hidden lg:flex flex-col text-left min-w-0">
                <span
                  className={`text-xs font-bold leading-tight truncate ${
                    action.primary ? 'text-[#0F4A2C]' : 'text-[#14261B]'
                  }`}
                >
                  {action.desktopTitle}
                </span>
                <span className="text-xs text-[#44574B] leading-tight mt-0.5 truncate">
                  {action.desktopSub}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
