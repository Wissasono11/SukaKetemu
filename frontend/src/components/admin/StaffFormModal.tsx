import React, { useCallback, useEffect, useState } from 'react'
import { sileo } from 'sileo'
import { X } from 'lucide-react'
import {
  createStaffAccount,
  updateStaffAccount,
  type StaffAccount,
  type StaffRole,
} from '../../services/staffAdminService'
import { clearLocationCache } from '../../services/locationService'
import type { PosSatpamInfo } from '../../types/lostFound'
import { useDialogA11y } from '../../hooks/useDialogA11y'

interface AddStaffModalProps {
  isOpen: boolean
  onClose: () => void
  securityPosts: PosSatpamInfo[]
  onCreated: (created: StaffAccount) => void
}

export const AddStaffModal: React.FC<AddStaffModalProps> = ({
  isOpen,
  onClose,
  securityPosts,
  onCreated,
}) => {
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newRole, setNewRole] = useState<StaffRole>('SATPAM')
  const [newPassword, setNewPassword] = useState('')
  const [newAssignedRoomId, setNewAssignedRoomId] = useState('')
  const [newShiftLabel, setNewShiftLabel] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)

  const closeAddModal = useCallback(() => {
    if (isCreating) return
    onClose()
    setNewName('')
    setNewEmail('')
    setNewRole('SATPAM')
    setNewPassword('')
    setNewAssignedRoomId('')
    setNewShiftLabel('')
    setAddError(null)
  }, [isCreating, onClose])

  const {
    containerRef: addContainerRef,
    handleBackdropMouseDown: handleAddBackdropMouseDown,
  } = useDialogA11y(isOpen, closeAddModal)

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
      onCreated(created)
      sileo.success({
        title: 'Akun petugas ditambahkan',
        description: `${created.name} (${created.role}) siap digunakan untuk login operasional.`,
      })
      onClose()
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

  if (!isOpen) return null

  return (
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
  )
}

interface ResetPasswordModalProps {
  target: StaffAccount | null
  onClose: () => void
  onUpdated: (updated: StaffAccount) => void
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({
  target,
  onClose,
  onUpdated,
}) => {
  const [resetPassword, setResetPassword] = useState('')
  const [resetError, setResetError] = useState<string | null>(null)
  const [isResetting, setIsResetting] = useState(false)

  useEffect(() => {
    if (target) {
      setResetPassword('')
      setResetError(null)
    }
  }, [target])

  const closeResetModal = useCallback(() => {
    if (isResetting) return
    onClose()
    setResetPassword('')
    setResetError(null)
  }, [isResetting, onClose])

  const {
    containerRef: resetContainerRef,
    handleBackdropMouseDown: handleResetBackdropMouseDown,
  } = useDialogA11y(Boolean(target), closeResetModal)

  const handleResetPassword = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!target) return

    if (resetPassword.length < 10 || resetPassword.length > 128) {
      setResetError('Kata sandi baru minimal 10 karakter.')
      return
    }

    setResetError(null)
    setIsResetting(true)
    try {
      const updated = await updateStaffAccount(target.id, { password: resetPassword })
      onUpdated(updated)
      sileo.success({
        title: 'Kata sandi diperbarui',
        description: `Kata sandi baru untuk ${updated.name} telah disimpan.`,
      })
      onClose()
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

  if (!target) return null

  return (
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
              {target.name}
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
            Masukkan kata sandi baru untuk akun <strong>{target.email}</strong>.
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
  )
}

interface AssignPosModalProps {
  target: StaffAccount | null
  securityPosts: PosSatpamInfo[]
  onClose: () => void
  onUpdated: (updated: StaffAccount) => void
}

export const AssignPosModal: React.FC<AssignPosModalProps> = ({
  target,
  securityPosts,
  onClose,
  onUpdated,
}) => {
  const [assignRoomId, setAssignRoomId] = useState('')
  const [assignShift, setAssignShift] = useState('')
  const [assignError, setAssignError] = useState<string | null>(null)
  const [isAssigning, setIsAssigning] = useState(false)

  useEffect(() => {
    if (target) {
      setAssignRoomId(target.assignedRoomId || '')
      setAssignShift(target.shiftLabel || '')
      setAssignError(null)
    }
  }, [target])

  const closeAssignModal = useCallback(() => {
    if (isAssigning) return
    onClose()
    setAssignRoomId('')
    setAssignShift('')
    setAssignError(null)
  }, [isAssigning, onClose])

  const {
    containerRef: assignContainerRef,
    handleBackdropMouseDown: handleAssignBackdropMouseDown,
  } = useDialogA11y(Boolean(target), closeAssignModal)

  const handleSaveAssignment = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!target) return

    setAssignError(null)
    setIsAssigning(true)
    try {
      const updated = await updateStaffAccount(target.id, {
        assignedRoomId: assignRoomId || null,
        shiftLabel: assignShift.trim() || null,
      })
      clearLocationCache()
      onUpdated(updated)
      sileo.success({
        title: 'Penugasan pos disimpan',
        description: updated.assignedRoom
          ? `${updated.name} ditugaskan ke ${updated.assignedRoom.name}.`
          : `${updated.name} dilepas dari penugasan pos.`,
      })
      onClose()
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

  if (!target) return null

  return (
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
              {target.name}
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
  )
}
