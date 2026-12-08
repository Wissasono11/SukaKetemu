import React, { useState } from 'react'
import {
  Shield,
  User,
  MapPin,
  EyeOff,
  Shapes,
} from 'lucide-react'
import type { LostFoundItem } from '../../types/lostFound'
import { getCategoryIcon } from '../../utils/categoryIcons'

interface ItemCardProps {
  item: LostFoundItem
  priority?: boolean
  onClick?: () => void
}

export const ItemCard: React.FC<ItemCardProps> = ({ item, priority = false, onClick }) => {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null)
  const imgError = Boolean(item.imageUrl) && failedImageUrl === item.imageUrl
  const isPosSatpam = item.custody === 'pos_satpam'

  return (
    <article className="h-full flex flex-col bg-white rounded-2xl overflow-hidden border border-slate-200/80 shadow-[0_2px_8px_rgba(20,38,27,0.04)] hover:shadow-md hover:border-[#155E38]/30 transition-all group">
      <button
        type="button"
        onClick={onClick}
        className="w-full h-full flex flex-col text-left active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#155E38]"
      >
        <div className="relative w-full shrink-0 aspect-[4/3] bg-slate-100 overflow-hidden">
          {!item.imageUrl || imgError ? (
            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-600 p-2 text-center">
              <Shapes className="w-8 h-8 opacity-60 mb-1" aria-hidden="true" />
              <span className="text-xs text-slate-600 font-medium">Foto Barang</span>
            </div>
          ) : (
            <img
              src={item.imageUrl}
              alt={item.imageAlt}
              loading={priority ? 'eager' : 'lazy'}
              fetchPriority={priority ? 'high' : undefined}
              width={400}
              height={300}
              onError={() => setFailedImageUrl(item.imageUrl ?? null)}
              className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                item.isPrivacySensitive ? 'blur-md scale-110' : ''
              }`}
            />
          )}

          <div className="absolute top-2 left-2 flex items-center gap-1 bg-white/95 px-2 py-0.5 rounded-md shadow-xs">
            {React.createElement(getCategoryIcon(item.category), {
              className: 'w-3 h-3 text-[#44574B]',
              'aria-hidden': true,
            })}
            <span className="text-xs font-medium text-[#14261B]">
              {item.categoryLabel}
            </span>
          </div>

          {item.isPrivacySensitive && (
            <div className="absolute inset-0 bg-[#14261B]/60 flex flex-col items-center justify-center p-2 text-center">
              <EyeOff className="w-4 h-4 text-white drop-shadow-sm mb-1" aria-hidden="true" />
              <span className="text-xs font-bold text-white bg-black/70 px-2.5 py-0.5 rounded-full tracking-wide">
                {item.privacyReason || 'Privasi UU PDP'}
              </span>
            </div>
          )}
        </div>

        <div className="p-3 flex flex-col flex-1 justify-between gap-2 w-full">
        <div className="flex flex-col gap-1">
          <div
            className={`inline-flex items-center gap-1 w-fit px-2 py-0.5 rounded-md text-xs font-bold ${
              isPosSatpam
                ? 'bg-[#E4F1E8] text-[#0F4A2C]'
                : 'bg-[#FEF3C7] text-[#92400E]'
            }`}
          >
            {isPosSatpam ? (
              <Shield className="w-3 h-3 text-[#0F4A2C]" />
            ) : (
              <User className="w-3 h-3 text-[#92400E]" />
            )}
            <span>{isPosSatpam ? 'Pos Satpam' : 'Dibawa Penemu'}</span>
          </div>

          <h4 className="text-sm font-bold text-[#14261B] line-clamp-1 mt-0.5 group-hover:text-[#155E38] transition-colors">
            {item.title}
          </h4>
        </div>

        <div className="flex items-center gap-1 text-[#44574B] text-xs">
          <MapPin className="w-3.5 h-3.5 text-[#155E38] flex-shrink-0" aria-hidden="true" />
          <span className="truncate">{item.locationDetail}</span>
        </div>
        </div>
      </button>
    </article>
  )
}
