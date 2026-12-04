import React from 'react'
import { X } from 'lucide-react'

interface ActiveFilterTagsProps {
  searchQuery: string
  posLabel: string | null
  custodyLabel: string | null
  dateLabel: string | null
  onClearQuery: () => void
  onClearPos: () => void
  onClearCustody: () => void
  onClearDate: () => void
}

export const ActiveFilterTags: React.FC<ActiveFilterTagsProps> = ({
  searchQuery,
  posLabel,
  custodyLabel,
  dateLabel,
  onClearQuery,
  onClearPos,
  onClearCustody,
  onClearDate,
}) => {
  const hasTags = searchQuery.trim() !== '' || posLabel || custodyLabel || dateLabel
  if (!hasTags) return null

  return (
    <div className="flex flex-wrap items-center gap-1.5 px-0.5 animate-in fade-in duration-150">
      {searchQuery.trim() && (
        <span className="inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-full bg-slate-100 text-[#14261B] text-xs font-medium border border-slate-200">
          "{searchQuery}"
          <button
            type="button"
            onClick={onClearQuery}
            className="min-w-[44px] min-h-[44px] -my-2 -mr-1 flex items-center justify-center rounded-full text-slate-600 hover:text-[#14261B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
            aria-label="Hapus filter kata kunci"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </span>
      )}

      {posLabel && (
        <span className="inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-full bg-[#E4F1E8] text-[#0F4A2C] text-xs font-semibold border border-[#155E38]/20">
          Pos: {posLabel}
          <button
            type="button"
            onClick={onClearPos}
            className="min-w-[44px] min-h-[44px] -my-2 -mr-1 flex items-center justify-center rounded-full hover:text-[#B3261E] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
            aria-label="Hapus filter pos"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </span>
      )}

      {custodyLabel && (
        <span className="inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-full bg-[#E4F1E8] text-[#0F4A2C] text-xs font-semibold border border-[#155E38]/20">
          {custodyLabel}
          <button
            type="button"
            onClick={onClearCustody}
            className="min-w-[44px] min-h-[44px] -my-2 -mr-1 flex items-center justify-center rounded-full hover:text-[#B3261E] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
            aria-label="Hapus filter status fisik"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </span>
      )}

      {dateLabel && (
        <span className="inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-full bg-[#E4F1E8] text-[#0F4A2C] text-xs font-semibold border border-[#155E38]/20">
          Waktu: {dateLabel}
          <button
            type="button"
            onClick={onClearDate}
            className="min-w-[44px] min-h-[44px] -my-2 -mr-1 flex items-center justify-center rounded-full hover:text-[#B3261E] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
            aria-label="Hapus filter waktu"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </span>
      )}
    </div>
  )
}
