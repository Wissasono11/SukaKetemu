import React, { useCallback, useEffect, useState } from 'react'
import { sileo } from 'sileo'
import {
  AlertTriangle,
  KeyRound,
  MapPin,
  Plus,
  Power,
  Shield,
  ShieldCheck,
  UserPlus,
} from 'lucide-react'
import {
  fetchStaffAccounts,
  updateStaffAccount,
  type StaffAccount,
} from '../../services/staffAdminService'
import { fetchSecurityPosts } from '../../services/locationService'
import type { PosSatpamInfo } from '../../types/lostFound'
import { AddStaffModal, AssignPosModal, ResetPasswordModal } from './StaffFormModal'

interface StaffManagerPanelProps {
  currentUserId?: string
}

export const StaffManagerPanel: React.FC<StaffManagerPanelProps> = ({ currentUserId }) => {
  const [accounts, setAccounts] = useState<StaffAccount[]>([])
  const [securityPosts, setSecurityPosts] = useState<PosSatpamInfo[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const [isAddOpen, setIsAddOpen] = useState(false)
  const [resetTarget, setResetTarget] = useState<StaffAccount | null>(null)
  const [assignTarget, setAssignTarget] = useState<StaffAccount | null>(null)

  const loadAccounts = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const data = await fetchStaffAccounts()
      setAccounts(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar akun petugas.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([fetchStaffAccounts(), fetchSecurityPosts()])
      .then(([data, posts]) => {
        if (!active) return
        setAccounts(data)
        setSecurityPosts(posts)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Gagal memuat daftar akun petugas.')
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleToggleActive = async (account: StaffAccount) => {
    if (account.id === currentUserId) return

    const nextActive = !account.isActive
    setBusyId(account.id)
    try {
      const updated = await updateStaffAccount(account.id, { isActive: nextActive })
      setAccounts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      sileo.success({
        title: nextActive ? 'Akun diaktifkan' : 'Akun dinonaktifkan',
        description: `${updated.name} kini berstatus ${nextActive ? 'Aktif' : 'Nonaktif'}.`,
      })
    } catch (err) {
      sileo.error({
        title: 'Gagal mengubah status akun',
        description: err instanceof Error ? err.message : 'Silakan coba lagi.',
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleAccountUpdated = useCallback((updated: StaffAccount) => {
    setAccounts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
  }, [])

  return (
    <>
      <section
        aria-labelledby="staff-manager-title"
        className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_2px_8px_rgba(20,38,27,0.03)] flex flex-col gap-4 text-left"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="staff-manager-title" className="text-sm font-bold text-[#14261B]">
              Manajemen Akun Petugas
            </h2>
            <p className="text-xs text-[#44574B]">
              Kelola akun operasional lokal untuk Satpam dan Admin SukaKetemu.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Tambah Petugas</span>
          </button>
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-2.5" aria-busy="true">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-20 rounded-xl border border-slate-200 bg-slate-50/70"
              />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50/60 p-4 flex flex-col gap-2.5"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B3261E] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs font-medium text-[#B3261E]">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadAccounts()}
              className="self-start min-h-[44px] px-3.5 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold transition-colors"
            >
              Muat Ulang Daftar
            </button>
          </div>
        ) : accounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center flex flex-col items-center gap-1.5">
            <UserPlus className="w-6 h-6 text-[#155E38]" aria-hidden="true" />
            <p className="text-xs font-bold text-[#14261B]">Belum ada akun petugas lokal</p>
            <p className="text-xs text-[#44574B]">
              Tambahkan akun Satpam atau Admin melalui tombol Tambah Petugas.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {accounts.map((account) => {
              const isSelf = account.id === currentUserId
              const isBusy = busyId === account.id
              const isAdmin = account.role === 'ADMIN'

              return (
                <li
                  key={account.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0 flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          isAdmin
                            ? 'bg-[#E4F1E8] text-[#155E38]'
                            : 'bg-[#EFF6FF] text-[#1C5DA8]'
                        }`}
                      >
                        {isAdmin ? (
                          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <Shield className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>{account.role}</span>
                      </span>

                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          account.isActive
                            ? 'bg-emerald-50 text-[#155E38] border border-emerald-200'
                            : 'bg-red-50 text-[#B3261E] border border-red-200'
                        }`}
                      >
                        {account.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>

                      {isSelf && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-200/80 text-[#14261B]">
                          Akun Anda
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-[#14261B] truncate">{account.name}</h3>
                    <p className="text-xs text-[#44574B] truncate">{account.email}</p>
                    {account.role === 'SATPAM' && (
                      <p className="text-[11px] text-[#155E38] font-medium mt-1 inline-flex items-center gap-1 flex-wrap">
                        <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>
                          {account.assignedRoom
                            ? `${account.assignedRoom.name}${account.shiftLabel ? ` (${account.shiftLabel})` : ''}`
                            : 'Belum ditugaskan ke Pos'}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {account.role === 'SATPAM' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setAssignTarget(account)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#14261B] inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
                        <span>Atur Pos</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setResetTarget(account)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#14261B] inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
                      <span>Reset Sandi</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSelf || isBusy}
                      title={
                        isSelf
                          ? 'Akun yang sedang dipakai tidak dapat dinonaktifkan'
                          : undefined
                      }
                      onClick={() => void handleToggleActive(account)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                        account.isActive
                          ? 'border border-red-200 bg-red-50 hover:bg-red-100 text-[#B3261E]'
                          : 'bg-[#155E38] hover:bg-[#0F4A2C] text-white'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {isBusy
                          ? 'Menyimpan...'
                          : account.isActive
                            ? 'Nonaktifkan'
                            : 'Aktifkan'}
                      </span>
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <AddStaffModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        securityPosts={securityPosts}
        onCreated={(created) => setAccounts((prev) => [created, ...prev])}
      />
      <ResetPasswordModal
        target={resetTarget}
        onClose={() => setResetTarget(null)}
        onUpdated={handleAccountUpdated}
      />
      <AssignPosModal
        target={assignTarget}
        securityPosts={securityPosts}
        onClose={() => setAssignTarget(null)}
        onUpdated={handleAccountUpdated}
      />
    </>
  )
}
