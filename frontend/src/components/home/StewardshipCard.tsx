import React from 'react'
import { HandHeart } from 'lucide-react'

export const StewardshipCard: React.FC = () => {
  return (
    <section className="w-full">
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-200/80 flex items-center gap-3 shadow-[0_2px_8px_rgba(20,38,27,0.02)]">
        <div className="w-10 h-10 rounded-xl bg-[#E4F1E8] text-[#155E38] flex items-center justify-center flex-shrink-0">
          <HandHeart className="w-5 h-5 text-[#155E38]" aria-hidden="true" />
        </div>
        <div className="flex flex-col lg:flex-row lg:items-center lg:gap-2 text-left">
          <span className="text-xs font-bold text-[#14261B] shrink-0">
            Amanah &amp; Tanggung Jawab
          </span>
          <span className="hidden lg:inline text-slate-300" aria-hidden="true">•</span>
          <span className="text-xs text-[#44574B] leading-snug mt-0.5 lg:mt-0">
            Menemukan barang di area UIN Sunan Kalijaga? Serahkan segera ke Pos Satpam terdekat.
          </span>
        </div>
      </div>
    </section>
  )
}
