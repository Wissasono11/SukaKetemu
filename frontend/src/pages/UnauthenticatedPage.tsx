import React from 'react'
import { Link } from 'react-router-dom'
import { API_BASE_URL, MYSUKA_DASHBOARD_URL } from '../config/portal'
import { SukaKetemuLogo } from '../components/common/SukaKetemuLogo'

export const UnauthenticatedPage: React.FC = () => {
  const ssoLoginUrl = `${API_BASE_URL}/auth/sso/login`

  return (
    <main className="min-h-screen bg-[#F8FAFC] text-[#14261B] font-['Plus_Jakarta_Sans',sans-serif] flex items-center justify-center px-4 py-10">
      <section
        aria-labelledby="unauthenticated-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm text-left"
      >
        <div className="flex items-center gap-3 mb-5">
          <SukaKetemuLogo className="w-10 h-8 shrink-0" decorative />
          <div>
            <h1 id="unauthenticated-title" className="text-lg font-bold text-[#14261B]">
              Masuk ke SukaKetemu
            </h1>
            <p className="text-xs text-[#44574B]">Lost &amp; Found FST UIN Sunan Kalijaga</p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-[#44574B] mb-5">
          Gunakan akun <span className="font-semibold text-[#14261B]">My-SUKA</span> (mahasiswa, dosen, atau staf) untuk melaporkan barang temuan, memantau kehilangan, dan mengajukan klaim.
        </p>

        <div className="flex flex-col gap-2.5">
          <a
            href={ssoLoginUrl}
            className="inline-flex w-full min-h-[44px] items-center justify-center rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] px-5 py-2.5 text-sm font-bold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2"
          >
            Masuk dengan My-SUKA
          </a>

          <a
            href={MYSUKA_DASHBOARD_URL}
            className="inline-flex w-full min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-[#44574B] hover:text-[#14261B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2"
          >
            Kembali ke Portal My-SUKA
          </a>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
          <span className="text-xs text-[#44574B]">Petugas Pos Satpam / Admin?</span>
          <Link
            to="/staff-login"
            className="inline-flex min-h-[44px] items-center text-xs font-bold text-[#155E38] hover:text-[#0F4A2C] hover:underline rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
          >
            Masuk Operasional
          </Link>
        </div>
      </section>
    </main>
  )
}

export default UnauthenticatedPage
