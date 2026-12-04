import React from 'react'
import { LogIn } from 'lucide-react'
import { MYSUKA_DASHBOARD_URL } from '../config/portal'
import { SukaKetemuLogo } from '../components/common/SukaKetemuLogo'

export const UnauthenticatedPage: React.FC = () => {
  return (
    <main className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4 py-10">
      <section
        aria-labelledby="unauthenticated-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm text-center"
      >
        <div className="flex justify-center mb-5">
          <SukaKetemuLogo className="w-12 h-9" decorative={false} />
        </div>

        <h1
          id="unauthenticated-title"
          className="text-xl font-bold text-slate-900 tracking-tight"
        >
          Masuk ke SukaKetemu
        </h1>

        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
          Sesi Anda belum aktif atau sudah berakhir. Untuk melaporkan barang hilang,
          mencatat temuan, dan mengelola klaim, silakan masuk menggunakan akun
          My-SUKA Anda.
        </p>

        <div className="mt-6">
          <a
            href={MYSUKA_DASHBOARD_URL}
            className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#14261B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E3A29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14261B] focus-visible:ring-offset-2"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            Masuk melalui My-SUKA
          </a>
        </div>

        <p className="mt-4 text-xs text-slate-500">
          Akses aplikasi ini terhubung langsung dengan portal resmi My-SUKA.
        </p>
      </section>
    </main>
  )
}

export default UnauthenticatedPage
