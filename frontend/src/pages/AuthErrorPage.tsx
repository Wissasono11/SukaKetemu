import React from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft } from 'lucide-react'
import { MYSUKA_DASHBOARD_URL } from '../config/portal'
import { SukaKetemuLogo } from '../components/common/SukaKetemuLogo'

interface ErrorDetail {
  title: string
  description: string
}

const ERROR_MESSAGES: Record<string, ErrorDetail> = {
  missing_token: {
    title: 'Tautan masuk tidak lengkap',
    description:
      'Parameter autentikasi dari My-SUKA tidak ditemukan. Silakan buka kembali SukaKetemu melalui dasbor My-SUKA.',
  },
  invalid_token: {
    title: 'Sesi masuk tidak valid',
    description:
      'Token autentikasi tidak dapat diverifikasi oleh server. Silakan ulangi proses masuk dari dasbor My-SUKA.',
  },
  expired_token: {
    title: 'Tautan masuk telah kedaluwarsa',
    description:
      'Batas waktu verifikasi masuk sudah habis. Kembali ke My-SUKA untuk memulai sesi baru.',
  },
  session_expired: {
    title: 'Sesi Anda telah berakhir',
    description:
      'Sesi aktif Anda di SukaKetemu sudah berakhir. Silakan masuk kembali melalui dasbor My-SUKA.',
  },
  sso_failed: {
    title: 'Gagal memverifikasi akses My-SUKA',
    description:
      'Terjadi kendala saat menghubungkan akun Anda dengan portal My-SUKA. Coba beberapa saat lagi dari dasbor My-SUKA.',
  },
  unauthorized: {
    title: 'Akses tidak diizinkan',
    description:
      'Akun Anda belum memiliki izin untuk mengakses halaman ini. Silakan periksa status akun Anda di My-SUKA.',
  },
}

const DEFAULT_ERROR: ErrorDetail = {
  title: 'Autentikasi gagal diproses',
  description:
    'Sesi masuk dari My-SUKA tidak dapat dilanjutkan. Silakan kembali ke dasbor My-SUKA dan coba masuk kembali.',
}

export const AuthErrorPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const rawReason = searchParams.get('reason')?.trim() ?? ''
  const normalizedReason = rawReason.toLowerCase()
  const detail = ERROR_MESSAGES[normalizedReason] ?? DEFAULT_ERROR

  return (
    <main className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4 py-10">
      <section
        aria-labelledby="auth-error-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm text-center"
      >
        <div className="flex justify-center mb-5">
          <SukaKetemuLogo className="w-12 h-9" decorative={false} />
        </div>

        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700 border border-amber-200">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>

        <h1
          id="auth-error-title"
          className="text-xl font-bold text-slate-900 tracking-tight"
        >
          {detail.title}
        </h1>

        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
          {detail.description}
        </p>

        {rawReason && (
          <p className="mt-3 inline-block rounded-lg bg-slate-100 px-3 py-1 text-xs font-mono text-slate-600">
            Kode: {rawReason}
          </p>
        )}

        <div className="mt-6">
          <a
            href={MYSUKA_DASHBOARD_URL}
            className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#14261B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E3A29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14261B] focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Kembali ke My-SUKA
          </a>
        </div>
      </section>
    </main>
  )
}

export default AuthErrorPage
