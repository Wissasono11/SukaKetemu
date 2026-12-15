import React from 'react'
import { StaffLoginFormCard } from '../components/auth/StaffLoginFormCard'

export const StaffLoginPage: React.FC = () => {
  return (
    <main className="min-h-screen bg-[#F8FAFC] text-[#14261B] font-['Plus_Jakarta_Sans',sans-serif] flex items-center justify-center px-4 py-10">
      <StaffLoginFormCard variant="default" showBackLink />
    </main>
  )
}

export default StaffLoginPage
