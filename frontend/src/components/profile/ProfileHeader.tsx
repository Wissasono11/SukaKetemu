import React from 'react'
import { ArrowLeft } from 'lucide-react'
import { MYSUKA_DASHBOARD_URL, PORTAL_PROFILE_PLACEHOLDER } from '../../config/portal'

export const ProfileHeader: React.FC = () => {
  return (
    <section className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div
          aria-hidden="true"
          className="w-11 h-11 rounded-xl bg-[#155E38] text-white flex items-center justify-center font-bold text-sm flex-shrink-0"
        >
          {PORTAL_PROFILE_PLACEHOLDER.initials}
        </div>
        <div className="flex flex-col min-w-0">
          <h2 className="text-sm font-extrabold text-[#14261B] truncate">
            {PORTAL_PROFILE_PLACEHOLDER.name}
          </h2>
          <span className="text-xs text-[#44574B] tabular-nums truncate">
            {PORTAL_PROFILE_PLACEHOLDER.identifier} · {PORTAL_PROFILE_PLACEHOLDER.statusLabel}
          </span>
          <span className="text-[11px] text-[#44574B] truncate mt-0.5">
            {PORTAL_PROFILE_PLACEHOLDER.affiliation}
          </span>
        </div>
      </div>

      <a
        href={MYSUKA_DASHBOARD_URL}
        className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2"
      >
        <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Kembali ke My-SUKA</span>
      </a>
    </section>
  )
}

export default ProfileHeader
