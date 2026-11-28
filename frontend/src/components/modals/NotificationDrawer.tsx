import React, { useState, useEffect } from 'react'
import {
  X,
  Radar,
  ShieldCheck,
  Bell,
  CheckCheck,
  ChevronRight,
  Loader2,
} from 'lucide-react'
import { NotificationSkeleton } from './NotificationSkeleton'
import { useDialogA11y } from '../../hooks/useDialogA11y'

export interface AppNotification {
  id: string
  type: 'aimatch' | 'claim' | 'system'
  title: string
  message: string
  timeAgo: string
  isRead: boolean
  actionLabel?: string
  actionTarget?: 'aimatch' | 'claim'
}

interface NotificationDrawerProps {
  isOpen: boolean
  onClose: () => void
  notifications: AppNotification[]
  onMarkAllAsRead: () => void
  onSelectNotification: (item: AppNotification) => void
  anchorRef?: React.RefObject<HTMLButtonElement | null>
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = (props) => {
  if (!props.isOpen) return null
  return <NotificationDrawerContent {...props} />
}

const NotificationDrawerContent: React.FC<NotificationDrawerProps> = ({
  onClose,
  notifications,
  onMarkAllAsRead,
  onSelectNotification,
  anchorRef,
}) => {
  const [isMarking, setIsMarking] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [popoverPos, setPopoverPos] = useState<{ top: number; right: number } | null>(null)
  const { containerRef, handleBackdropMouseDown } = useDialogA11y(true, onClose)

  useEffect(() => {
    const timer = window.setTimeout(() => setIsLoading(false), 200)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    const updateAnchorPosition = () => {
      if (typeof window === 'undefined') return
      const isDesktop = window.matchMedia('(min-width: 1024px)').matches
      if (!isDesktop || !anchorRef?.current) {
        setPopoverPos(null)
        return
      }
      const rect = anchorRef.current.getBoundingClientRect()
      setPopoverPos({
        top: Math.round(rect.bottom + 8),
        right: Math.max(16, Math.round(window.innerWidth - rect.right)),
      })
    }

    updateAnchorPosition()
    window.addEventListener('resize', updateAnchorPosition)
    return () => window.removeEventListener('resize', updateAnchorPosition)
  }, [anchorRef])

  const unreadCount = notifications.filter((n) => !n.isRead).length

  const handleMarkAll = () => {
    setIsMarking(true)
    setTimeout(() => {
      setIsMarking(false)
      onMarkAllAsRead()
    }, 300)
  }

  const renderIcon = (type: AppNotification['type']) => {
    switch (type) {
      case 'aimatch':
        return (
          <div className="w-8 h-8 rounded-full bg-[#E4F1E8] text-[#155E38] flex items-center justify-center flex-shrink-0">
            <Radar className="w-4 h-4" />
          </div>
        )
      case 'claim':
        return (
          <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
        )
      default:
        return (
          <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0">
            <Bell className="w-4 h-4" />
          </div>
        )
    }
  }

  return (
    <div
      onMouseDown={handleBackdropMouseDown}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs lg:bg-transparent lg:backdrop-blur-none flex justify-end animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Notifikasi"
    >
      <div
        ref={containerRef}
        style={
          popoverPos
            ? {
                position: 'fixed',
                top: `${popoverPos.top}px`,
                right: `${popoverPos.right}px`,
              }
            : undefined
        }
        className="bg-white w-full max-w-sm sm:max-w-md lg:w-[390px] h-full lg:h-auto lg:max-h-[min(78vh,520px)] lg:rounded-2xl lg:border lg:border-slate-200 flex flex-col shadow-2xl lg:shadow-[0_16px_44px_rgba(20,38,27,0.16)] animate-in slide-in-from-right lg:slide-in-from-right-0 lg:slide-in-from-top-2 lg:zoom-in-95 duration-200 text-left overflow-hidden"
      >
        {/* Header Drawer / Popover */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100 flex-shrink-0 bg-white">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-[#14261B]">Notifikasi</h3>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#155E38] text-white text-xs font-bold leading-none">
                {unreadCount} Baru
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={isMarking}
                onClick={handleMarkAll}
                className="text-xs font-semibold text-[#155E38] hover:text-[#0F4A2C] px-2 py-1 rounded-md transition-colors flex items-center gap-1 disabled:opacity-60"
              >
                {isMarking ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCheck className="w-3.5 h-3.5" />
                )}
                <span>{isMarking ? 'Menandai...' : 'Tandai Dibaca'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup notifikasi"
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* List Notifikasi */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 flex flex-col gap-2.5">
          {isLoading ? (
            <NotificationSkeleton count={4} />
          ) : notifications.length === 0 ? (
            <div className="py-14 flex flex-col items-center justify-center text-center p-4">
              <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                <Bell className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-[#14261B]">Belum Ada Notifikasi</p>
              <p className="text-xs text-[#44574B] mt-1 max-w-xs">
                Pembaruan seputar kecocokan radar AI dan status klaim pos satpam akan muncul di sini.
              </p>
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                onClick={() => onSelectNotification(item)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelectNotification(item)
                  }
                }}
                className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col gap-1.5 text-left active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                  item.isRead
                    ? 'bg-white border-slate-200/80 hover:bg-slate-50'
                    : 'bg-[#E4F1E8]/35 border-[#155E38]/20 hover:bg-[#E4F1E8]/55'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {renderIcon(item.type)}
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold text-[#14261B] truncate">
                        {item.title}
                      </span>
                      <span className="text-xs text-[#44574B]">
                        {item.timeAgo}
                      </span>
                    </div>
                  </div>

                  {!item.isRead && (
                    <span className="w-2 h-2 rounded-full bg-[#155E38] flex-shrink-0 mt-1" />
                  )}
                </div>

                <p className="text-xs text-[#44574B] leading-relaxed pl-10">
                  {item.message}
                </p>

                {item.actionLabel && (
                  <div className="pl-10 pt-0.5 flex items-center gap-1 text-xs font-bold text-[#155E38]">
                    <span>{item.actionLabel}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
