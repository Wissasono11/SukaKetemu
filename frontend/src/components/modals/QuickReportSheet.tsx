import React from 'react'
import { X, FileSearch, Camera } from 'lucide-react'
import { useDialogA11y } from '../../hooks/useDialogA11y'

interface QuickReportSheetProps {
  isOpen: boolean
  onClose: () => void
  onSelectType: (type: 'lost' | 'found') => void
}

export const QuickReportSheet: React.FC<QuickReportSheetProps> = ({
  isOpen,
  onClose,
  onSelectType,
}) => {
  const { containerRef, handleBackdropMouseDown } = useDialogA11y(isOpen, onClose)
  if (!isOpen) return null

  return (
    <div
      onMouseDown={handleBackdropMouseDown}
      className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Pilih Jenis Laporan"
    >
      <div
        ref={containerRef}
        className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 shadow-lg border border-slate-100 flex flex-col gap-4 animate-in slide-in-from-bottom-8 sm:zoom-in-95 duration-200"
      >
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex flex-col text-left">
            <h2 className="text-base font-bold text-[#14261B]">Pilih Jenis Laporan</h2>
            <p className="text-xs text-[#44574B]">Pilih layanan cepat Lost &amp; Found UIN Sunan Kalijaga</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pilihan laporan"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#44574B] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              onClose()
              onSelectType('lost')
            }}
            className="flex items-center gap-3.5 p-3.5 rounded-2xl border border-[#155E38]/20 bg-[#E4F1E8]/50 hover:bg-[#E4F1E8] text-left transition-all group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
          >
            <div className="w-11 h-11 rounded-xl bg-[#155E38] text-white flex items-center justify-center flex-shrink-0 group-hover:bg-[#0F4A2C] transition-colors">
              <FileSearch className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-[#0F4A2C]">Lapor Barang Hilang</span>
              <span className="text-[11px] text-[#44574B]">Saya kehilangan barang di area kampus</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose()
              onSelectType('found')
            }}
            className="flex items-center gap-3.5 p-3.5 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left transition-all group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
          >
            <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 text-[#155E38] flex items-center justify-center flex-shrink-0 shadow-xs">
              <Camera className="w-5 h-5 text-[#155E38]" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-[#14261B]">Lapor Barang Temuan</span>
              <span className="text-[11px] text-[#44574B]">Saya menemukan barang milik orang lain</span>
            </div>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-100 text-[#14261B] text-xs font-semibold hover:bg-slate-200 mt-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
        >
          Batal
        </button>
      </div>
    </div>
  )
}
