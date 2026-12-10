import React from 'react'
import { X } from 'lucide-react'
import { useDialogA11y } from '../../hooks/useDialogA11y'

interface ModalShellProps {
  isOpen: boolean
  onClose: () => void
  title: string
  subtitle?: string
  titleId: string
  closeLabel: string
  maxWidthClass?: string
  children: React.ReactNode
}

export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  titleId,
  closeLabel,
  maxWidthClass = 'max-w-md',
  children,
}) => {
  const { containerRef, handleBackdropMouseDown } = useDialogA11y(isOpen, onClose)

  if (!isOpen) return null

  return (
    <div
      onMouseDown={handleBackdropMouseDown}
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        ref={containerRef}
        className={`bg-[#F8FAFC] rounded-t-3xl sm:rounded-2xl ${maxWidthClass} w-full max-h-[90vh] overflow-y-auto p-5 border border-slate-200 flex flex-col gap-3.5 text-left shadow-xl`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h3 id={titleId} className="text-sm font-bold text-[#14261B]">
              {title}
            </h3>
            {subtitle && <p className="text-xs text-[#44574B]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="min-w-[44px] min-h-[44px] -mt-2 -mr-2 rounded-full flex items-center justify-center text-[#44574B] hover:bg-slate-200/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {children}
      </div>
    </div>
  )
}
