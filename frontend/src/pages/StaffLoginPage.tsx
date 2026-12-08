import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, Loader2, Eye, EyeOff } from 'lucide-react'
import { apiJson } from '../services/apiClient'
import { useAuthSession } from '../hooks/useAuthSession'
import { SukaKetemuLogo } from '../components/common/SukaKetemuLogo'

export const StaffLoginPage: React.FC = () => {
  const navigate = useNavigate()
  const { refreshSession } = useAuthSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setIsSubmitting(true)
    try {
      const loginRes = await apiJson<{
        user?: { role?: 'USER' | 'SATPAM' | 'ADMIN' }
      }>('/auth/local-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      })
      await refreshSession()
      if (loginRes.user?.role === 'ADMIN') {
        navigate('/admin', { replace: true })
      } else if (loginRes.user?.role === 'SATPAM') {
        navigate('/operasional', { replace: true })
      } else {
        navigate('/dashboard', { replace: true })
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Login operasional gagal')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#F8FAFC] text-[#14261B] font-['Plus_Jakarta_Sans',sans-serif] flex items-center justify-center px-4 py-10">
      <section
        aria-labelledby="staff-login-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm text-left"
      >
        <div className="flex items-center gap-3 mb-5">
          <SukaKetemuLogo className="w-10 h-8 shrink-0" decorative />
          <div>
            <h1 id="staff-login-title" className="text-lg font-bold text-[#14261B]">
              Login Operasional Kampus
            </h1>
            <p className="text-xs text-[#44574B]">Khusus Petugas Pos Satpam &amp; Admin</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="staff-email" className="text-xs font-bold text-[#14261B]">
              Email Operasional
            </label>
            <input
              id="staff-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="satpam@uin-suka.ac.id"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-[#14261B] placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="staff-password" className="text-xs font-bold text-[#14261B]">
              Kata Sandi
            </label>
            <div className="relative">
              <input
                id="staff-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 pl-3 pr-11 py-2.5 text-sm font-medium text-[#14261B] placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 w-11 inline-flex items-center justify-center text-[#44574B] hover:text-[#14261B] rounded-r-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-2.5 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-xs font-medium text-[#B3261E]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[44px] mt-1 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] disabled:opacity-60 px-5 py-2.5 text-sm font-bold text-white inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Memverifikasi...</span>
              </>
            ) : (
              'Masuk sebagai Petugas'
            )}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-100 text-center">
          <Link
            to="/dashboard"
            className="inline-flex min-h-[44px] items-center justify-center px-2 text-xs font-semibold text-[#44574B] hover:text-[#14261B] hover:underline rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
          >
            Kembali
          </Link>
        </div>
      </section>
    </main>
  )
}

export default StaffLoginPage
