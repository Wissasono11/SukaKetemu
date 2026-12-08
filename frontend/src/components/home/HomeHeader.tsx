import React from 'react'
import { Link } from 'react-router-dom'
import { Bell, ShieldCheck } from 'lucide-react'
import { useAuthSession } from '../../hooks/useAuthSession'
import type { TabId } from './BottomNav'

interface HomeHeaderProps {
  onNotificationClick: () => void
  isNotificationOpen?: boolean
  notificationButtonRef?: React.RefObject<HTMLButtonElement | null>
  hasUnread?: boolean
  unreadCount?: number
  activeTab?: TabId
}

const TAB_HEADER_COPY: Record<TabId, { title: string; subtitle: string }> = {
  beranda: {
    title: 'Beranda Temuan',
    subtitle: 'Cari barang temuan & laporkan kehilangan di area FST UIN Sunan Kalijaga',
  },
  eksplor: {
    title: 'Sentra Pos Keamanan',
    subtitle: 'Pantau sebaran Pos Satpam FST dan titik penitipan barang kampus',
  },
  'cocok-ai': {
    title: 'Radar Kecocokan AI',
    subtitle: 'Bandingkan kandidat barang temuan yang paling mirip dengan laporan Anda',
  },
  profil: {
    title: 'Laporan & Tiket',
    subtitle: 'Pantau riwayat laporan barang Anda dan kelola tiket serah terima QR/OTP',
  },
}

export const HomeHeader: React.FC<HomeHeaderProps> = ({
  onNotificationClick,
  isNotificationOpen = false,
  notificationButtonRef,
  hasUnread = false,
  unreadCount = 0,
  activeTab = 'beranda',
}) => {
  const { user } = useAuthSession()
  const desktopCopy = TAB_HEADER_COPY[activeTab]
  const isStaff = user.role === 'ADMIN' || user.role === 'SATPAM'
  const staffPath = user.role === 'ADMIN' ? '/admin' : '/operasional'
  const staffLabel = user.role === 'ADMIN' ? 'Dasbor Admin' : 'Operasional'

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3 transition-all text-left">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-2.5">
        {/* Mobile (< lg): Profil Simple Inisial + Sapaan */}
        <div className="flex items-center gap-2.5 flex-1 min-w-0 text-left lg:hidden">
          <div
            aria-hidden="true"
            className="w-10 h-10 rounded-full bg-[#E4F1E8] border border-[#C59B27]/50 text-[#0F4A2C] font-bold text-xs tracking-wider flex items-center justify-center flex-shrink-0 shadow-2xs"
          >
            {user.initials}
          </div>

          <div className="flex flex-col min-w-0 text-left">
            <span className="text-xs font-medium text-[#44574B] leading-tight truncate">
              Assalamu&apos;alaikum,
            </span>
            <h1 className="text-sm font-bold text-[#14261B] tracking-tight mt-0.5 leading-tight truncate">
              {user.name}
            </h1>
          </div>
        </div>

        {/* Desktop (>= lg): Workspace Top Bar */}
        <div className="hidden lg:flex flex-col min-w-0 text-left">
          <h1 className="text-lg font-bold text-[#14261B] tracking-tight leading-snug truncate">
            {desktopCopy.title}
          </h1>
          <p className="text-xs text-[#44574B] truncate">
            {desktopCopy.subtitle}
          </p>
        </div>

        {/* Right Action: Mobile Staff Return + Notification */}
        <div className="flex items-center gap-1.5 shrink-0">
          {isStaff && (
            <Link
              to={staffPath}
              className="lg:hidden min-h-[44px] px-3 py-2 rounded-xl bg-[#E4F1E8] hover:bg-[#D5E9DC] border border-[#155E38]/30 text-[#0F4A2C] text-xs font-bold inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
              <span>{staffLabel}</span>
            </Link>
          )}
          <button
            ref={notificationButtonRef}
            type="button"
            aria-expanded={isNotificationOpen}
            aria-haspopup="dialog"
            aria-label={
              unreadCount > 0
                ? `Notifikasi Kampus (${unreadCount} belum dibaca)`
                : 'Notifikasi Kampus'
            }
            onClick={onNotificationClick}
            className={`relative min-w-[44px] min-h-[44px] px-2 lg:px-3 flex items-center justify-center gap-2 rounded-xl lg:border transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] flex-shrink-0 ${
              isNotificationOpen
                ? 'bg-[#E4F1E8] text-[#0F4A2C] lg:border-[#155E38]/30'
                : 'lg:border-slate-200 lg:bg-white text-[#44574B] hover:bg-slate-100 lg:hover:bg-slate-50 hover:text-[#14261B]'
            }`}
          >
            <span className="relative flex items-center justify-center">
              <Bell className="w-5 h-5 lg:w-4 lg:h-4" aria-hidden="true" />
              {hasUnread && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#B3261E] ring-2 ring-white" />
              )}
            </span>
            <span className="hidden lg:inline text-xs font-semibold text-[#14261B]">
              Notifikasi
            </span>
            {unreadCount > 0 && (
              <span className="hidden lg:inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#155E38] text-white text-[11px] font-bold leading-none">
                {unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  )
}
