import React, { useState } from 'react'
import { ArrowLeft, Clock } from 'lucide-react'
import { useAuthSession } from '../../hooks/useAuthSession'
import { useDialogA11y } from '../../hooks/useDialogA11y'

export const IdleWarningModal: React.FC = () => {
  const { showIdleWarning, portalDashboardUrl, extendSession, dismissIdleWarning } =
    useAuthSession()
  const [isExtending, setIsExtending] = useState(false)

  const { containerRef, handleBackdropMouseDown } = useDialogA11y(
    showIdleWarning,
    dismissIdleWarning
  )

  if (!showIdleWarning) return null

  const handleStaySignedIn = async () => {
    if (isExtending) return
    setIsExtending(true)
    try {
      await extendSession()
    } finally {
      setIsExtending(false)
    }
  }

  return (
    <div
      onMouseDown={handleBackdropMouseDown}
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="idle-warning-title"
      aria-describedby="idle-warning-desc"
    >
      <div
        ref={containerRef}
        className="bg-white rounded-xl max-w-sm w-full p-5 border border-slate-200 shadow-lg flex flex-col gap-4 text-left animate-in zoom-in-95 duration-150"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] border border-[#C59B27]/40 text-[#92400E] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col min-w-0">
            <h2 id="idle-warning-title" className="text-sm font-bold text-[#14261B]">
              Sesi Akan Berakhir dalam 2 Menit
            </h2>
            <p id="idle-warning-desc" className="text-xs text-[#44574B] mt-1 leading-relaxed">
              Anda tidak aktif selama beberapa waktu. Pilih &ldquo;Tetap Masuk&rdquo; untuk
              melanjutkan sesi SukaKetemu atau kembali ke Portal My-SUKA.
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-2 border-t border-slate-100">
          <a
            href={portalDashboardUrl}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#14261B] inline-flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Kembali ke My-SUKA</span>
          </a>

          <button
            type="button"
            disabled={isExtending}
            onClick={handleStaySignedIn}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] disabled:opacity-60 text-xs font-bold text-white inline-flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2"
          >
            {isExtending ? 'Memperpanjang...' : 'Tetap Masuk'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default IdleWarningModal
