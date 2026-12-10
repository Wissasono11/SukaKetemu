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
  X,
} from 'lucide-react'
import {
  createStaffAccount,
  fetchStaffAccounts,
  updateStaffAccount,
  type StaffAccount,
  type StaffRole,
} from '../../services/staffAdminService'
import { clearLocationCache, fetchSecurityPosts } from '../../services/locationService'
import type { PosSatpamInfo } from '../../types/lostFound'
import { useDialogA11y } from '../../hooks/useDialogA11y'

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
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newRole, setNewRole] = useState<StaffRole>('SATPAM')
  const [newPassword, setNewPassword] = useState('')
  const [newAssignedRoomId, setNewAssignedRoomId] = useState('')
  const [newShiftLabel, setNewShiftLabel] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)

  const [resetTarget, setResetTarget] = useState<StaffAccount | null>(null)
  const [resetPassword, setResetPassword] = useState('')
  const [resetError, setResetError] = useState<string | null>(null)
  const [isResetting, setIsResetting] = useState(false)

  const [assignTarget, setAssignTarget] = useState<StaffAccount | null>(null)
  const [assignRoomId, setAssignRoomId] = useState('')
  const [assignShift, setAssignShift] = useState('')
  const [assignError, setAssignError] = useState<string | null>(null)
  const [isAssigning, setIsAssigning] = useState(false)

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

  const closeAddModal = useCallback(() => {
    if (isCreating) return
    setIsAddOpen(false)
    setNewName('')
    setNewEmail('')
    setNewRole('SATPAM')
    setNewPassword('')
    setNewAssignedRoomId('')
    setNewShiftLabel('')
    setAddError(null)
  }, [isCreating])

  const closeResetModal = useCallback(() => {
    if (isResetting) return
    setResetTarget(null)
    setResetPassword('')
    setResetError(null)
  }, [isResetting])

  const closeAssignModal = useCallback(() => {
    if (isAssigning) return
    setAssignTarget(null)
    setAssignRoomId('')
    setAssignShift('')
    setAssignError(null)
  }, [isAssigning])

  const {
    containerRef: addContainerRef,
    handleBackdropMouseDown: handleAddBackdropMouseDown,
  } = useDialogA11y(isAddOpen, closeAddModal)
  const {
    containerRef: resetContainerRef,
    handleBackdropMouseDown: handleResetBackdropMouseDown,
  } = useDialogA11y(Boolean(resetTarget), closeResetModal)
  const {
    containerRef: assignContainerRef,
    handleBackdropMouseDown: handleAssignBackdropMouseDown,
  } = useDialogA11y(Boolean(assignTarget), closeAssignModal)

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault()
    const trimmedName = newName.trim()
    const trimmedEmail = newEmail.trim()

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setAddError('Nama petugas harus 2–100 karakter.')
      return
    }
    if (!trimmedEmail) {
      setAddError('Email wajib diisi.')
      return
    }
    if (newPassword.length < 10 || newPassword.length > 128) {
      setAddError('Kata sandi minimal 10 karakter.')
      return
    }

    setAddError(null)
    setIsCreating(true)
    try {
      const created = await createStaffAccount({
        name: trimmedName,
        email: trimmedEmail,
        role: newRole,
        password: newPassword,
        assignedRoomId: newRole === 'SATPAM' ? newAssignedRoomId || null : null,
        shiftLabel: newRole === 'SATPAM' ? newShiftLabel.trim() || null : null,
      })
      clearLocationCache()
      setAccounts((prev) => [created, ...prev])
      sileo.success({
        title: 'Akun petugas ditambahkan',
        description: `${created.name} (${created.role}) siap digunakan untuk login operasional.`,
      })
      setIsAddOpen(false)
      setNewName('')
      setNewEmail('')
      setNewRole('SATPAM')
      setNewPassword('')
      setNewAssignedRoomId('')
      setNewShiftLabel('')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal membuat akun petugas.'
      setAddError(message)
      sileo.error({
        title: 'Gagal menambah petugas',
        description: message,
      })
    } finally {
      setIsCreating(false)
    }
  }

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

  const handleResetPassword = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!resetTarget) return

    if (resetPassword.length < 10 || resetPassword.length > 128) {
      setResetError('Kata sandi baru minimal 10 karakter.')
      return
    }

    setResetError(null)
    setIsResetting(true)
    try {
      const updated = await updateStaffAccount(resetTarget.id, { password: resetPassword })
      setAccounts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      sileo.success({
        title: 'Kata sandi diperbarui',
        description: `Kata sandi baru untuk ${updated.name} telah disimpan.`,
      })
      setResetTarget(null)
      setResetPassword('')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal mereset kata sandi.'
      setResetError(message)
      sileo.error({
        title: 'Gagal mereset kata sandi',
        description: message,
      })
    } finally {
      setIsResetting(false)
    }
  }

  const handleSaveAssignment = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!assignTarget) return

    setAssignError(null)
    setIsAssigning(true)
    try {
      const updated = await updateStaffAccount(assignTarget.id, {
        assignedRoomId: assignRoomId || null,
        shiftLabel: assignShift.trim() || null,
      })
      clearLocationCache()
      setAccounts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      sileo.success({
        title: 'Penugasan pos disimpan',
        description: updated.assignedRoom
          ? `${updated.name} ditugaskan ke ${updated.assignedRoom.name}.`
          : `${updated.name} dilepas dari penugasan pos.`,
      })
      setAssignTarget(null)
      setAssignRoomId('')
      setAssignShift('')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menyimpan penugasan pos.'
      setAssignError(message)
      sileo.error({
        title: 'Gagal mengatur pos',
        description: message,
      })
    } finally {
      setIsAssigning(false)
    }
  }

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
                        onClick={() => {
                          setAssignTarget(account)
                          setAssignRoomId(account.assignedRoomId || '')
                          setAssignShift(account.shiftLabel || '')
                          setAssignError(null)
                        }}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#14261B] inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
                        <span>Atur Pos</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setResetTarget(account)
                        setResetPassword('')
                        setResetError(null)
                      }}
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

      {/* Modal Tambah Petugas */}
      {isAddOpen && (
        <div
          onMouseDown={handleAddBackdropMouseDown}
          className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-staff-modal-title"
        >
          <div
            ref={addContainerRef}
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl max-h-[92vh] overflow-y-auto overscroll-contain p-5 shadow-lg border border-slate-100 flex flex-col gap-4 text-left"
          >
            <div className="flex items-start justify-between gap-3 pb-2 border-b border-slate-100">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#155E38]">
                  Akun Operasional Lokal
                </span>
                <h3
                  id="add-staff-modal-title"
                  className="text-sm font-bold text-[#14261B] mt-0.5"
                >
                  Tambah Petugas Baru
                </h3>
              </div>
              <button
                type="button"
                onClick={closeAddModal}
                aria-label="Tutup modal tambah petugas"
                className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#44574B] transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreate(e)} className="flex flex-col gap-3.5">
              {addError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-[#B3261E]"
                >
                  {addError}
                </div>
              )}

              <label className="flex flex-col gap-1.5 text-xs font-bold text-[#14261B]">
                <span>Nama Lengkap</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-[#14261B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-bold text-[#14261B]">
                <span>Email Operasional</span>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="petugas@sukaketemu.local"
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-[#14261B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-bold text-[#14261B]">
                <span>Peran</span>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as StaffRole)}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#14261B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
                >
                  <option value="SATPAM">SATPAM</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </label>

              {newRole === 'SATPAM' && (
                <>
                  <label className="flex flex-col gap-1.5 text-xs font-bold text-[#14261B]">
                    <span>Pos Jaga (Opsional)</span>
                    <select
                      value={newAssignedRoomId}
                      onChange={(e) => setNewAssignedRoomId(e.target.value)}
                      className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#14261B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
                    >
                      <option value="">Belum ditugaskan</option>
                      {securityPosts.map((pos) => (
                        <option key={pos.id} value={pos.id}>
                          {pos.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5 text-xs font-bold text-[#14261B]">
                    <span>Shift (Opsional)</span>
                    <input
                      type="text"
                      maxLength={60}
                      value={newShiftLabel}
                      onChange={(e) => setNewShiftLabel(e.target.value)}
                      placeholder="Contoh: Shift Pagi (07.00 - 14.00)"
                      className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-[#14261B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
                    />
                  </label>
                </>
              )}

              <label className="flex flex-col gap-1.5 text-xs font-bold text-[#14261B]">
                <span>Kata Sandi Awal (min. 10 karakter)</span>
                <input
                  type="password"
                  required
                  minLength={10}
                  maxLength={128}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 10 karakter"
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-[#14261B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isCreating}
                  onClick={closeAddModal}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-[#14261B] disabled:opacity-60 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold disabled:opacity-60 transition-colors"
                >
                  {isCreating ? 'Menyimpan...' : 'Simpan Petugas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reset Kata Sandi */}
      {resetTarget && (
        <div
          onMouseDown={handleResetBackdropMouseDown}
          className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-password-modal-title"
        >
          <div
            ref={resetContainerRef}
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl max-h-[92vh] overflow-y-auto overscroll-contain p-5 shadow-lg border border-slate-100 flex flex-col gap-4 text-left"
          >
            <div className="flex items-start justify-between gap-3 pb-2 border-b border-slate-100">
              <div className="min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#155E38]">
                  Reset Kata Sandi
                </span>
                <h3
                  id="reset-password-modal-title"
                  className="text-sm font-bold text-[#14261B] truncate mt-0.5"
                >
                  {resetTarget.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeResetModal}
                aria-label="Tutup modal reset kata sandi"
                className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#44574B] transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(e) => void handleResetPassword(e)} className="flex flex-col gap-3.5">
              {resetError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-[#B3261E]"
                >
                  {resetError}
                </div>
              )}

              <p className="text-xs text-[#44574B] leading-relaxed">
                Masukkan kata sandi baru untuk akun <strong>{resetTarget.email}</strong>.
              </p>

              <label className="flex flex-col gap-1.5 text-xs font-bold text-[#14261B]">
                <span>Kata Sandi Baru (min. 10 karakter)</span>
                <input
                  type="password"
                  required
                  minLength={10}
                  maxLength={128}
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="Minimal 10 karakter"
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-[#14261B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isResetting}
                  onClick={closeResetModal}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-[#14261B] disabled:opacity-60 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isResetting}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold disabled:opacity-60 transition-colors"
                >
                  {isResetting ? 'Menyimpan...' : 'Simpan Sandi Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Atur Penugasan Pos */}
      {assignTarget && (
        <div
          onMouseDown={handleAssignBackdropMouseDown}
          className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-pos-modal-title"
        >
          <div
            ref={assignContainerRef}
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl max-h-[92vh] overflow-y-auto overscroll-contain p-5 shadow-lg border border-slate-100 flex flex-col gap-4 text-left"
          >
            <div className="flex items-start justify-between gap-3 pb-2 border-b border-slate-100">
              <div className="min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#155E38]">
                  Penugasan Pos Satpam
                </span>
                <h3
                  id="assign-pos-modal-title"
                  className="text-sm font-bold text-[#14261B] truncate mt-0.5"
                >
                  {assignTarget.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeAssignModal}
                aria-label="Tutup modal penugasan pos"
                className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#44574B] transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveAssignment(e)} className="flex flex-col gap-3.5">
              {assignError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-[#B3261E]"
                >
                  {assignError}
                </div>
              )}

              <label className="flex flex-col gap-1.5 text-xs font-bold text-[#14261B]">
                <span>Titik Pos Jaga</span>
                <select
                  value={assignRoomId}
                  onChange={(e) => setAssignRoomId(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#14261B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
                >
                  <option value="">Belum ditugaskan</option>
                  {securityPosts.map((pos) => (
                    <option key={pos.id} value={pos.id}>
                      {pos.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-bold text-[#14261B]">
                <span>Shift (Opsional)</span>
                <input
                  type="text"
                  maxLength={60}
                  value={assignShift}
                  onChange={(e) => setAssignShift(e.target.value)}
                  placeholder="Contoh: Shift Pagi (07.00 - 14.00)"
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-[#14261B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isAssigning}
                  onClick={closeAssignModal}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-[#14261B] disabled:opacity-60 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isAssigning}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold disabled:opacity-60 transition-colors"
                >
                  {isAssigning ? 'Menyimpan...' : 'Simpan Penugasan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
