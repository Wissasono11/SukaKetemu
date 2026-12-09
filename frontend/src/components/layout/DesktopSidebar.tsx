import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Home,
  Compass,
  Radar,
  Ticket,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronUp,
  ArrowLeft,
  LogOut,
  ShieldCheck,
  X,
} from 'lucide-react'
import type { TabId } from '../home/BottomNav'
import { useAuthSession } from '../../hooks/useAuthSession'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import { SukaKetemuLogo } from '../common/SukaKetemuLogo'

export interface SidebarNavItem<T extends string = string> {
  id: T
  label: string
  icon: React.ElementType
}

interface DesktopSidebarProps<T extends string = TabId> {
  activeTab: T
  onTabChange: (tab: T) => void
  onPlusClick?: () => void
  aiMatchCount?: number
  isCollapsed: boolean
  onToggleCollapse: () => void
  navItems?: SidebarNavItem<T>[]
  showPrimaryCta?: boolean
  primaryActionLabel?: string
  primaryActionIcon?: React.ElementType
  secondaryAction?: {
    label: string
    icon: React.ElementType
    onClick: () => void
  }
  showStaffShortcut?: boolean
  subtitle?: string
}

const DEFAULT_NAV_ITEMS: SidebarNavItem<TabId>[] = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'eksplor', label: 'Eksplor Pos', icon: Compass },
  { id: 'cocok-ai', label: 'Radar AI', icon: Radar },
  { id: 'profil', label: 'Laporan & Tiket', icon: Ticket },
]

const CollapsedTooltip: React.FC<{ label: string; isCollapsed: boolean }> = ({
  label,
  isCollapsed,
}) => {
  if (!isCollapsed) return null
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 px-2.5 py-1.5 rounded-lg bg-[#14261B] text-white text-xs font-semibold whitespace-nowrap shadow-lg opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-150 z-50"
    >
      {label}
    </span>
  )
}

export function DesktopSidebar<T extends string = TabId>({
  activeTab,
  onTabChange,
  onPlusClick,
  aiMatchCount = 0,
  isCollapsed,
  onToggleCollapse,
  navItems,
  showPrimaryCta = true,
  primaryActionLabel = 'Buat Laporan',
  primaryActionIcon: PrimaryIcon = Plus,
  secondaryAction,
  showStaffShortcut = true,
  subtitle = 'FST UIN Suka',
}: DesktopSidebarProps<T>) {
  const items = (navItems ?? DEFAULT_NAV_ITEMS) as SidebarNavItem<T>[]
  const navigate = useNavigate()
  const { user, authSource, portalDashboardUrl, logoutLocal } = useAuthSession()
  const isStaff = user.role === 'SATPAM' || user.role === 'ADMIN'
  const isStaffLocal = authSource === 'local' && isStaff
  const [isAccountOpen, setIsAccountOpen] = useState(false)
  const { containerRef: accountRef, handleBackdropMouseDown: handleAccountBackdrop } = useDialogA11y(
    isAccountOpen,
    () => setIsAccountOpen(false)
  )

  return (
    <>
      <aside
        aria-label="Navigasi Desktop SukaKetemu"
        className={`hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-[var(--ms-navbar-offset,0px)] lg:h-[calc(100vh-var(--ms-navbar-offset,0px))] bg-white border-r border-slate-200 justify-between transition-[width] duration-200 ease-out z-30 ${
          isCollapsed ? 'lg:w-[76px]' : 'lg:w-64'
        }`}
      >
        {/* Top Section: Brand + Toggle + Primary CTA + Nav */}
        <div className="flex flex-col gap-4 p-3">
          {/* Brand Header & Collapse Toggle */}
          <div
            className={`flex items-center ${
              isCollapsed ? 'flex-col gap-2.5 pt-1' : 'justify-between px-1 pt-1'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-10 h-10 rounded-xl bg-[#E4F1E8]/70 border border-[#155E38]/15 flex items-center justify-center shrink-0 p-1 shadow-2xs"
              >
                <SukaKetemuLogo
                  decorative={!isCollapsed}
                  className="w-full h-full"
                />
              </div>
              {!isCollapsed && (
                <div className="flex flex-col min-w-0 text-left">
                  <span className="text-sm font-extrabold text-[#14261B] tracking-tight truncate">
                    SukaKetemu
                  </span>
                  <span className="text-xs text-[#44574B] truncate">
                    {subtitle}
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleCollapse}
              aria-expanded={!isCollapsed}
              aria-label={isCollapsed ? 'Buka sidebar navigasi' : 'Tutup sidebar menjadi ikon'}
              title={isCollapsed ? 'Buka sidebar' : 'Tutup sidebar'}
              className="group relative w-11 h-11 rounded-lg border border-slate-200/80 bg-slate-50/70 hover:bg-[#E4F1E8] hover:border-[#155E38]/30 text-[#44574B] hover:text-[#155E38] flex items-center justify-center transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
            >
              {isCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              )}
              <CollapsedTooltip label={isCollapsed ? 'Buka Sidebar' : 'Tutup Sidebar'} isCollapsed={isCollapsed} />
            </button>
          </div>

          {/* Primary CTA */}
          {showPrimaryCta && onPlusClick && (
            <div className={isCollapsed ? 'flex justify-center' : ''}>
              <button
                type="button"
                onClick={onPlusClick}
                aria-label={primaryActionLabel}
                title={isCollapsed ? primaryActionLabel : undefined}
                className={`group relative flex items-center justify-center gap-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] active:scale-[0.98] text-white font-bold text-sm shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2 ${
                  isCollapsed ? 'w-11 h-11 p-0' : 'w-full py-2.5 px-3.5'
                }`}
              >
                <PrimaryIcon className="w-4 h-4 stroke-[2.5] shrink-0" aria-hidden="true" />
                {!isCollapsed && <span>{primaryActionLabel}</span>}
                <CollapsedTooltip label={primaryActionLabel} isCollapsed={isCollapsed} />
              </button>
            </div>
          )}

          {/* Main Navigation Menu */}
          <nav aria-label="Menu Utama" className="flex flex-col gap-1">
            {!isCollapsed && (
              <span className="px-2.5 pb-1 text-xs font-bold uppercase tracking-wider text-[#44574B]/80 text-left">
                Menu Utama
              </span>
            )}

            {items.map((item) => {
              const Icon = item.icon
              const isActive = activeTab === item.id
              const showBadge = item.id === 'cocok-ai' && aiMatchCount > 0
              const tooltipLabel = showBadge
                ? `${item.label} (${aiMatchCount} baru)`
                : item.label

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={tooltipLabel}
                  title={isCollapsed ? tooltipLabel : undefined}
                  className={`group relative flex items-center rounded-xl transition-colors min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                    isCollapsed ? 'justify-center px-0 w-11 h-11 mx-auto' : 'justify-between px-3 py-2.5 w-full'
                  } ${
                    isActive
                      ? 'bg-[#E4F1E8] text-[#0F4A2C] font-bold'
                      : 'text-[#44574B] hover:bg-slate-50 hover:text-[#14261B] font-medium'
                  }`}
                >
                  <span className={`flex items-center ${isCollapsed ? '' : 'gap-3 min-w-0'}`}>
                    <span className="relative flex items-center justify-center shrink-0">
                      <Icon
                        className={`w-5 h-5 ${isActive ? 'text-[#155E38]' : 'text-[#44574B] group-hover:text-[#14261B]'}`}
                        aria-hidden="true"
                      />
                      {isCollapsed && showBadge && (
                        <span
                          aria-hidden="true"
                          className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#155E38] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white"
                        >
                          {aiMatchCount > 9 ? '9+' : aiMatchCount}
                        </span>
                      )}
                    </span>

                    {!isCollapsed && (
                      <span className="text-sm truncate">{item.label}</span>
                    )}
                  </span>

                  {!isCollapsed && showBadge && (
                    <span className="px-2 py-0.5 rounded-full bg-[#155E38] text-white text-xs font-bold leading-none">
                      {aiMatchCount > 9 ? '9+' : aiMatchCount}
                    </span>
                  )}

                  <CollapsedTooltip label={tooltipLabel} isCollapsed={isCollapsed} />
                </button>
              )
            })}

            {showStaffShortcut && isStaff && (
              <button
                type="button"
                onClick={() => navigate(user.role === 'ADMIN' ? '/admin' : '/operasional')}
                aria-label={user.role === 'ADMIN' ? 'Dasbor Admin' : 'Operasional Pos'}
                title={
                  isCollapsed
                    ? user.role === 'ADMIN'
                      ? 'Dasbor Admin'
                      : 'Operasional Pos'
                    : undefined
                }
                className={`group relative flex items-center rounded-xl transition-colors min-h-[44px] text-[#44574B] hover:bg-slate-50 hover:text-[#14261B] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                  isCollapsed ? 'justify-center px-0 w-11 h-11 mx-auto' : 'justify-between px-3 py-2.5 w-full'
                }`}
              >
                <span className={`flex items-center ${isCollapsed ? '' : 'gap-3 min-w-0'}`}>
                  <ShieldCheck className="w-5 h-5 text-[#155E38] shrink-0" aria-hidden="true" />
                  {!isCollapsed && (
                    <span className="text-sm truncate">
                      {user.role === 'ADMIN' ? 'Dasbor Admin' : 'Operasional Pos'}
                    </span>
                  )}
                </span>
                <CollapsedTooltip
                  label={user.role === 'ADMIN' ? 'Dasbor Admin' : 'Operasional Pos'}
                  isCollapsed={isCollapsed}
                />
              </button>
            )}
          </nav>
        </div>

        {/* Bottom Section: Optional Secondary Link + Dedicated User Profile */}
        <div className="p-3 border-t border-slate-100 flex flex-col gap-1.5">
          {secondaryAction && (() => {
            const SecondaryIcon = secondaryAction.icon
            return (
              <button
                type="button"
                onClick={secondaryAction.onClick}
                aria-label={secondaryAction.label}
                title={isCollapsed ? secondaryAction.label : undefined}
                className={`group relative flex items-center rounded-xl text-[#44574B] hover:bg-slate-50 hover:text-[#14261B] font-medium transition-colors min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                  isCollapsed ? 'justify-center w-11 h-11 mx-auto p-0' : 'gap-3 w-full px-3 py-2 text-left'
                }`}
              >
                <SecondaryIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {!isCollapsed && <span className="text-xs font-semibold truncate">{secondaryAction.label}</span>}
                <CollapsedTooltip label={secondaryAction.label} isCollapsed={isCollapsed} />
              </button>
            )
          })()}
          <button
            type="button"
            onClick={() => setIsAccountOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={isAccountOpen}
            aria-label={`Profil Akun ${user.name} dan Navigasi My-SUKA`}
            title={isCollapsed ? `Profil Akun (${user.name})` : undefined}
            className={`group relative flex items-center rounded-xl hover:bg-slate-50 transition-colors min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
              isCollapsed ? 'justify-center w-11 h-11 mx-auto p-0' : 'justify-between gap-2.5 w-full p-2 text-left'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#E4F1E8] border border-[#C59B27]/60 text-[#0F4A2C] font-bold text-xs tracking-wider flex items-center justify-center shrink-0">
                {user.initials}
              </div>
              {!isCollapsed && (
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold text-[#14261B] truncate">
                    {user.name}
                  </span>
                  <span className="text-xs text-[#155E38] font-medium truncate">
                    {user.statusLabel}
                  </span>
                </div>
              )}
            </div>
            {!isCollapsed && (
              <ChevronUp className="w-4 h-4 text-[#44574B] shrink-0" aria-hidden="true" />
            )}
            <CollapsedTooltip label={`Profil Akun (${user.name})`} isCollapsed={isCollapsed} />
          </button>
        </div>
      </aside>

      {/* Dialog Profil Akun User (Identitas & Kembali ke My-SUKA) */}
      {isAccountOpen && (
        <div
          onMouseDown={handleAccountBackdrop}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="desktop-account-title"
        >
          <div
            ref={accountRef}
            className="bg-white rounded-xl max-w-sm w-full p-5 border border-slate-200 shadow-lg flex flex-col gap-4 text-left animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 id="desktop-account-title" className="text-sm font-bold text-[#14261B]">
                Profil Akun Portal
              </h2>
              <button
                type="button"
                onClick={() => setIsAccountOpen(false)}
                aria-label="Tutup Profil Akun"
                className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#44574B] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-[#155E38] text-white font-bold text-sm flex items-center justify-center shrink-0">
                {user.initials}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-extrabold text-[#14261B] truncate">
                  {user.name}
                </span>
                <span className="text-xs text-[#44574B] tabular-nums truncate">
                  {user.identifier}
                </span>
                <span className="text-xs text-[#44574B] truncate">
                  {user.affiliation}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#E4F1E8]/60 border border-[#155E38]/20 flex items-center gap-2.5 text-xs text-[#0F4A2C]">
              <ShieldCheck className="w-4 h-4 text-[#155E38] shrink-0" aria-hidden="true" />
              <span className="font-semibold">{user.statusLabel}</span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsAccountOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#14261B] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                Tutup
              </button>
              {isStaffLocal ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsAccountOpen(false)
                    void logoutLocal()
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-bold text-white inline-flex items-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Keluar Akun</span>
                </button>
              ) : (
                <a
                  href={portalDashboardUrl}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-xs font-bold text-white inline-flex items-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Kembali ke My-SUKA</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
