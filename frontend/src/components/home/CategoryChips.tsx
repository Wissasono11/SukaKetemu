import React, { useMemo } from 'react'
import type { ItemCategory, LostFoundItem } from '../../types/lostFound'
import { CATEGORIES, INITIAL_ITEMS } from '../../data/mockItems'
import { getCategoryIcon } from '../../utils/categoryIcons'

interface CategoryChipsProps {
  selectedCategory: ItemCategory
  onSelectCategory: (category: ItemCategory) => void
  totalCount?: number
  items?: LostFoundItem[]
}

export const CategoryChips: React.FC<CategoryChipsProps> = ({
  selectedCategory,
  onSelectCategory,
  items = INITIAL_ITEMS,
}) => {
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: items.length }
    items.forEach((item) => {
      counts[item.category] = (counts[item.category] || 0) + 1
    })
    return counts
  }, [items])

  return (
    <section className="w-full flex flex-col gap-2">
      <div className="flex items-center justify-between px-0.5">
        <h3 className="text-xs font-bold text-[#14261B] tracking-tight">
          Kategori Barang
        </h3>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto lg:overflow-visible lg:flex-wrap pb-1.5 lg:pb-0 pt-0.5 no-scrollbar -mx-4 px-4 lg:mx-0 lg:px-0 scroll-smooth">
        {CATEGORIES.map((cat) => {
          const isActive = selectedCategory === cat.id
          const count = categoryCounts[cat.id] || 0
          const CatIcon = getCategoryIcon(cat.id)

          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectCategory(cat.id)}
              className={`flex-shrink-0 min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                isActive
                  ? 'bg-[#155E38] text-white shadow-sm ring-1 ring-[#155E38]'
                  : 'bg-white text-[#44574B] border border-slate-200/80 hover:bg-slate-50'
              }`}
            >
              <CatIcon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-[#155E38]'}`} />
              <span>{cat.label}</span>
              {count > 0 && (
                <span
                  className={`text-xs font-bold px-1.5 py-0.5 rounded-full leading-none ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-[#44574B]'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
