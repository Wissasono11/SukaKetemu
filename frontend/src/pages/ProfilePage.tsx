import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { sileo } from 'sileo'
import { Plus, AlertTriangle } from 'lucide-react'
import { ProfileHeader } from '../components/profile/ProfileHeader'
import { ProfileStats } from '../components/profile/ProfileStats'
import { MyReportCard } from '../components/profile/MyReportCard'
import { MyReportCardSkeleton } from '../components/profile/MyReportCardSkeleton'
import { ProfileHelpCard } from '../components/profile/ProfileHelpCard'
import { ClaimTicketCard } from '../components/modals/claim/ClaimTicketCard'
import { ClaimHistoryCard } from '../components/modals/claim/ClaimHistoryCard'
import { ClaimTicketSkeleton } from '../components/modals/claim/ClaimTicketSkeleton'
import type { ClaimTicket, ItemCategory, UserReportItem } from '../types/lostFound'
import { getClaimTickets, getMyReports, updateClaimTicketStatus } from '../services/userDataService'
import { cancelPendingClaim, verifyHandoverOtp } from '../services/claimService'
import { deleteMyReport, updateMyReport } from '../services/reportService'
import { useAuthSession } from '../hooks/useAuthSession'
import { useDialogA11y } from '../hooks/useDialogA11y'

const REPORT_CATEGORY_OPTIONS: { value: Exclude<ItemCategory, 'all'>; label: string }[] = [
  { value: 'elektronik', label: 'Elektronik' },
  { value: 'dokumen', label: 'Dokumen / KTM' },
  { value: 'tas', label: 'Tas / Dompet' },
  { value: 'botol', label: 'Botol Minum' },
  { value: 'ibadah', label: 'Perlengkapan Ibadah' },
  { value: 'lainnya', label: 'Lainnya' },
]

interface ProfilePageProps {
  onNavigateToLapor?: (type: 'lost' | 'found') => void
  onOpenAiMatch?: () => void
  onNavigateToPos?: (posName: string) => void
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  onNavigateToLapor,
  onOpenAiMatch,
  onNavigateToPos,
}) => {
  const { user } = useAuthSession()
  const isStaff = user.role === 'SATPAM' || user.role === 'ADMIN'
  const [activeTab, setActiveTab] = useState<'laporan' | 'klaim'>('laporan')
  const [handoverQrToken, setHandoverQrToken] = useState('')
  const [handoverOtp, setHandoverOtp] = useState('')
  const [isVerifyingHandover, setIsVerifyingHandover] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [myReports, setMyReports] = useState<UserReportItem[]>([])
  const [claimTickets, setClaimTickets] = useState<ClaimTicket[]>([])
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null)
  const { containerRef: cancelDialogRef, handleBackdropMouseDown: handleCancelBackdrop } =
    useDialogA11y(Boolean(cancelTargetId), () => setCancelTargetId(null))

  const [editTarget, setEditTarget] = useState<UserReportItem | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editCategory, setEditCategory] = useState<Exclude<ItemCategory, 'all'>>('lainnya')
  const [editFinderContact, setEditFinderContact] = useState('')
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const { containerRef: editDialogRef, handleBackdropMouseDown: handleEditBackdrop } =
    useDialogA11y(Boolean(editTarget), () => {
      if (!isSavingEdit) setEditTarget(null)
    })

  const [deleteTarget, setDeleteTarget] = useState<UserReportItem | null>(null)
  const [isDeletingReport, setIsDeletingReport] = useState(false)
  const { containerRef: deleteDialogRef, handleBackdropMouseDown: handleDeleteBackdrop } =
    useDialogA11y(Boolean(deleteTarget), () => {
      if (!isDeletingReport) setDeleteTarget(null)
    })

  const [closingReportId, setClosingReportId] = useState<string | null>(null)

  const loadProfileData = useCallback(async () => {
    const [loadedReports, loadedTickets] = await Promise.all([
      getMyReports(),
      getClaimTickets(),
    ])
    setMyReports(loadedReports)
    setClaimTickets(loadedTickets)
  }, [])

  useEffect(() => {
    let active = true
    const minSkeletonDelay = new Promise<void>((resolve) =>
      window.setTimeout(resolve, 220)
    )

    Promise.all([getMyReports(), getClaimTickets(), minSkeletonDelay])
      .then(([loadedReports, loadedTickets]) => {
        if (!active) return
        setMyReports(loadedReports)
        setClaimTickets(loadedTickets)
        setLoadError(null)
      })
      .catch(() => {
        if (active) {
          setLoadError('Gagal memuat data laporan dan tiket dari perangkat.')
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const handleRetry = async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      await loadProfileData()
    } catch {
      setLoadError('Gagal memuat ulang data profil. Coba beberapa saat lagi.')
    } finally {
      setIsLoading(false)
    }
  }

  const activeReportsCount = myReports.filter((r) => r.status !== 'selesai').length
  const activeTickets = claimTickets.filter(
    (t) => t.status === 'ready_for_pickup' || t.status === 'waiting_review'
  )
  const historyTickets = claimTickets.filter(
    (t) => t.status === 'completed' || t.status === 'cancelled'
  )
  const completedCount = myReports.filter((r) => r.status === 'selesai').length

  const handleConfirmCancelTicket = async () => {
    if (!cancelTargetId) return
    const targetId = cancelTargetId
    setCancelTargetId(null)
    try {
      await cancelPendingClaim(targetId)
      setClaimTickets((prev) =>
        prev.map((t) =>
          t.id === targetId
            ? { ...t, status: 'cancelled' as const, statusLabel: 'Dibatalkan Pengguna' }
            : t
        )
      )
      void updateClaimTicketStatus(targetId, 'cancelled', 'Dibatalkan Pengguna')
      sileo.info({
        title: 'Tiket klaim dibatalkan',
        description: 'Tiket dipindahkan ke riwayat. Anda dapat mengajukan klaim ulang.',
      })
    } catch (err) {
      sileo.error({
        title: 'Gagal membatalkan tiket',
        description: err instanceof Error ? err.message : 'Coba beberapa saat lagi.',
      })
    }
  }

  const handleStaffHandover = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!handoverQrToken.trim() || !/^\d{6}$/.test(handoverOtp.trim())) {
      sileo.error({ title: 'Masukkan Token QR dan OTP 6-digit' })
      return
    }
    setIsVerifyingHandover(true)
    try {
      const res = await verifyHandoverOtp({
        qrTicketToken: handoverQrToken.trim(),
        otp: handoverOtp.trim(),
      })
      setHandoverQrToken('')
      setHandoverOtp('')
      sileo.success({ title: 'Serah terima tervalidasi', description: res.message })
      await loadProfileData()
    } catch (err) {
      sileo.error({
        title: 'Validasi serah terima gagal',
        description: err instanceof Error ? err.message : 'Periksa token QR & OTP.',
      })
    } finally {
      setIsVerifyingHandover(false)
    }
  }

  const openEditModal = (report: UserReportItem) => {
    setEditTarget(report)
    setEditTitle(report.title)
    setEditDescription(report.description ?? '')
    setEditCategory(report.category === 'all' ? 'lainnya' : report.category)
    setEditFinderContact('')
  }

  const handleSubmitEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editTarget) return
    const trimmedTitle = editTitle.trim()
    if (trimmedTitle.length < 3) {
      sileo.error({ title: 'Judul laporan minimal 3 karakter' })
      return
    }
    setIsSavingEdit(true)
    try {
      await updateMyReport(editTarget.id, {
        title: trimmedTitle,
        description: editDescription.trim() || null,
        category: editCategory,
        ...(editTarget.type === 'found' &&
        editTarget.custody === 'dibawa_penemu' &&
        editFinderContact.trim()
          ? { finderContact: editFinderContact.trim() }
          : {}),
      })
      sileo.success({ title: 'Laporan berhasil diperbarui' })
      setEditTarget(null)
      await loadProfileData()
    } catch (err) {
      sileo.error({
        title: 'Gagal memperbarui laporan',
        description: err instanceof Error ? err.message : 'Coba beberapa saat lagi.',
      })
    } finally {
      setIsSavingEdit(false)
    }
  }

  const handleCloseReportToSelesai = async (report: UserReportItem) => {
    setClosingReportId(report.id)
    try {
      await updateMyReport(report.id, { status: 'SELESAI' })
      sileo.success({
        title: 'Laporan ditandai selesai',
        description: 'Laporan telah dipindahkan ke status selesai.',
      })
      await loadProfileData()
    } catch (err) {
      sileo.error({
        title: 'Gagal menandai selesai',
        description: err instanceof Error ? err.message : 'Coba beberapa saat lagi.',
      })
    } finally {
      setClosingReportId(null)
    }
  }

  const handleConfirmDeleteReport = async () => {
    if (!deleteTarget) return
    setIsDeletingReport(true)
    try {
      await deleteMyReport(deleteTarget.id)
      sileo.success({ title: 'Laporan berhasil dihapus' })
      setDeleteTarget(null)
      await loadProfileData()
    } catch (err) {
      sileo.error({
        title: 'Gagal menghapus laporan',
        description: err instanceof Error ? err.message : 'Coba beberapa saat lagi.',
      })
    } finally {
      setIsDeletingReport(false)
    }
  }

  const cancelTargetTicket = claimTickets.find((t) => t.id === cancelTargetId)

  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 lg:pt-6 pb-28 lg:pb-10 flex flex-col gap-4 text-left">
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
        {/* Kolom Kiri Desktop: Ringkasan Aktivitas & Bantuan (Profil & Logout ada di Footer Sidebar) */}
        <div className="lg:col-span-4 lg:sticky lg:top-24 flex flex-col gap-4">
          <div className="lg:hidden">
            <ProfileHeader />
          </div>

          <ProfileStats
            reportCount={activeReportsCount}
            activeTicketCount={activeTickets.length}
            completedCount={completedCount}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
          />

          <div className="hidden lg:block">
            <ProfileHelpCard />
          </div>
        </div>

        {/* Kolom Kanan Desktop: Tab Laporan Saya vs Tiket Klaim */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {isStaff && (
            <form
              onSubmit={handleStaffHandover}
              className="p-4 rounded-xl bg-[#E4F1E8]/60 border border-[#155E38]/25 flex flex-col gap-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#0F4A2C]">
                  Validasi Serah Terima Petugas Pos (QR &amp; OTP)
                </h3>
                <Link
                  to={user.role === 'ADMIN' ? '/admin' : '/operasional'}
                  className="text-xs font-bold text-[#155E38] hover:text-[#0F4A2C] hover:underline"
                >
                  {user.role === 'ADMIN' ? 'Buka Dasbor Admin' : 'Buka Mode Kamera & Hotspot'}
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={handoverQrToken}
                  onChange={(e) => setHandoverQrToken(e.target.value)}
                  placeholder="Token Tiket (SKT-TKT-...)"
                  className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={handoverOtp}
                  onChange={(e) => setHandoverOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="OTP 6 digit"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={isVerifyingHandover}
                className="self-start min-h-[40px] px-4 py-2 rounded-lg bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold disabled:opacity-60"
              >
                {isVerifyingHandover ? 'Memvalidasi...' : 'Selesaikan Serah Terima'}
              </button>
            </form>
          )}
          {/* Tab Navigasi */}
          <div
            role="tablist"
            aria-label="Daftar Aktivitas Profil"
            className="flex border-b border-slate-200 gap-6 px-1 text-xs"
          >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'laporan'}
          onClick={() => setActiveTab('laporan')}
          className={`min-h-[44px] pb-2 font-bold transition-colors relative flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] rounded-t-md ${
            activeTab === 'laporan'
              ? 'text-[#155E38]'
              : 'text-[#44574B] hover:text-[#14261B]'
          }`}
        >
          <span>Laporan Saya</span>
          <span className="text-[11px] font-semibold text-[#44574B] tabular-nums">
            ({myReports.length})
          </span>
          {activeTab === 'laporan' && (
            <span
              aria-hidden="true"
              className="absolute bottom-0 inset-x-0 h-0.5 bg-[#155E38]"
            />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'klaim'}
          onClick={() => setActiveTab('klaim')}
          className={`min-h-[44px] pb-2 font-bold transition-colors relative flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] rounded-t-md ${
            activeTab === 'klaim'
              ? 'text-[#155E38]'
              : 'text-[#44574B] hover:text-[#14261B]'
          }`}
        >
          <span>Tiket Klaim</span>
          <span className="text-[11px] font-semibold text-[#44574B] tabular-nums">
            ({activeTickets.length})
          </span>
          {activeTab === 'klaim' && (
            <span
              aria-hidden="true"
              className="absolute bottom-0 inset-x-0 h-0.5 bg-[#155E38]"
            />
          )}
        </button>
      </div>

      {/* State Error */}
      {loadError && !isLoading ? (
        <section
          role="alert"
          className="p-5 rounded-xl bg-white border border-red-200 flex flex-col gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#B3261E] flex-shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <h3 className="text-sm font-bold text-[#14261B]">
                Data Profil Gagal Dimuat
              </h3>
              <p className="text-xs text-[#44574B] leading-relaxed">
                {loadError} Periksa penyimpanan browser lalu coba lagi.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2"
          >
            Muat Ulang Data
          </button>
        </section>
      ) : activeTab === 'laporan' ? (
        /* 4. Konten Tab Laporan Saya */
        <section aria-label="Daftar Laporan Saya" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-xs text-[#44574B] font-medium">
              {myReports.length} riwayat laporan
            </span>
            {onNavigateToLapor && (
              <button
                type="button"
                onClick={() => onNavigateToLapor('lost')}
                className="min-h-[44px] px-2 text-xs font-bold text-[#155E38] hover:text-[#0F4A2C] inline-flex items-center gap-1 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lapor Baru</span>
              </button>
            )}
          </div>

          {isLoading ? (
            <MyReportCardSkeleton count={3} />
          ) : myReports.length === 0 ? (
            <div className="p-6 rounded-xl bg-white border border-slate-200 text-center flex flex-col items-center gap-2.5">
              <p className="text-xs font-bold text-[#14261B]">
                Belum Ada Laporan Terdaftar
              </p>
              <p className="text-xs text-[#44574B] max-w-xs leading-relaxed">
                Laporan barang hilang atau temuan yang Anda kirim akan tercatat di sini untuk dipantau statusnya.
              </p>
              {onNavigateToLapor && (
                <button
                  type="button"
                  onClick={() => onNavigateToLapor('lost')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2"
                >
                  Buat Laporan Pertama
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-xl bg-white border border-slate-200 divide-y divide-slate-200 overflow-hidden">
              {myReports.map((report) => (
                <MyReportCard
                  key={report.id}
                  item={report}
                  onOpenAiMatch={onOpenAiMatch}
                  onNavigateToPos={onNavigateToPos}
                  onReportUpdated={() => void loadProfileData()}
                  onEdit={openEditModal}
                  onCloseReport={(item) => void handleCloseReportToSelesai(item)}
                  onDelete={setDeleteTarget}
                  isClosing={closingReportId === report.id}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        /* 5. Konten Tab Tiket Klaim */
        <section aria-label="Tiket Klaim" className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-0.5 text-xs text-[#44574B] font-medium">
            <span>Tunjukkan QR &amp; OTP saat mengambil barang di pos</span>
          </div>

          {isLoading ? (
            <div className="flex flex-col gap-3">
              <ClaimTicketSkeleton />
            </div>
          ) : activeTickets.length === 0 && historyTickets.length === 0 ? (
            <div className="p-6 rounded-xl bg-white border border-slate-200 text-center flex flex-col items-center gap-2">
              <p className="text-xs font-bold text-[#14261B]">
                Belum Ada Tiket Klaim
              </p>
              <p className="text-xs text-[#44574B] max-w-xs leading-relaxed">
                Tiket pengambilan beserta QR &amp; OTP akan muncul setelah Anda mengajukan klaim barang di Beranda atau Radar AI.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {activeTickets.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {activeTickets.map((ticket) => (
                    <ClaimTicketCard
                      key={`${ticket.id}:${ticket.otpExpiresInSeconds ?? ''}`}
                      ticket={ticket}
                      onNavigateToPos={onNavigateToPos}
                      onRequestCancel={(id) => setCancelTargetId(id)}
                    />
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-white border border-slate-200 text-center text-xs text-[#44574B]">
                  Tidak ada tiket pengambilan yang sedang aktif saat ini.
                </div>
              )}

              {historyTickets.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold text-[#14261B] px-0.5">
                    Riwayat Klaim ({historyTickets.length})
                  </h3>
                  <div className="flex flex-col gap-2">
                    {historyTickets.map((ticket) => (
                      <ClaimHistoryCard key={ticket.id} ticket={ticket} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 6. Informasi Bantuan Pos Satpam (Mobile/Tablet) */}
      <div className="lg:hidden">
        <ProfileHelpCard />
      </div>
        </div>
      </div>

      {/* Dialog Konfirmasi Pembatalan Tiket */}
      {cancelTargetTicket && (
        <div
          onMouseDown={handleCancelBackdrop}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-ticket-title"
        >
          <div
            ref={cancelDialogRef}
            className="bg-white rounded-xl max-w-sm w-full p-5 border border-slate-200 flex flex-col gap-3 text-left shadow-lg"
          >
            <h3 id="cancel-ticket-title" className="text-sm font-bold text-[#14261B]">
              Batalkan Tiket #{cancelTargetTicket.ticketNumber}?
            </h3>
            <p className="text-xs text-[#44574B] leading-relaxed">
              Kode QR dan OTP pengambilan untuk <strong>{cancelTargetTicket.itemTitle}</strong> akan dinonaktifkan. Anda perlu mengajukan klaim ulang jika ingin mengambil barang ini.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCancelTargetId(null)}
                className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold text-[#44574B] hover:bg-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                Pertahankan Tiket
              </button>
              <button
                type="button"
                onClick={handleConfirmCancelTicket}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#B3261E] hover:bg-[#8C1D18] text-white text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B3261E] focus-visible:ring-offset-2"
              >
                Batalkan Klaim
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Laporan */}
      {editTarget && (
        <div
          onMouseDown={handleEditBackdrop}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-report-title"
        >
          <div
            ref={editDialogRef}
            className="bg-[#F8FAFC] rounded-2xl max-w-md w-full p-5 border border-slate-200 text-left shadow-xl"
          >
            <form onSubmit={handleSubmitEdit} className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-0.5">
              <h3 id="edit-report-title" className="text-sm font-bold text-[#14261B]">
                Edit Laporan
              </h3>
              <p className="text-xs text-[#44574B]">
                Perbarui informasi laporan agar lebih akurat untuk pencocokan.
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="edit-report-name" className="text-xs font-bold text-[#14261B]">
                Nama Barang
              </label>
              <input
                id="edit-report-name"
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#14261B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="edit-report-category" className="text-xs font-bold text-[#14261B]">
                Kategori
              </label>
              <select
                id="edit-report-category"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value as Exclude<ItemCategory, 'all'>)}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#14261B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                {REPORT_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="edit-report-desc" className="text-xs font-bold text-[#14261B]">
                Deskripsi Tambahan
              </label>
              <textarea
                id="edit-report-desc"
                rows={3}
                maxLength={1000}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Tambahkan ciri fisik atau detail lokasi..."
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#14261B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              />
            </div>

            {editTarget.type === 'found' && editTarget.custody === 'dibawa_penemu' && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="edit-report-contact" className="text-xs font-bold text-[#14261B]">
                  Kontak Penemu (Opsional)
                </label>
                <input
                  id="edit-report-contact"
                  type="text"
                  maxLength={50}
                  value={editFinderContact}
                  onChange={(e) => setEditFinderContact(e.target.value)}
                  placeholder="Isi untuk memperbarui nomor WhatsApp/kontak"
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#14261B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                disabled={isSavingEdit}
                onClick={() => setEditTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-[#44574B] hover:bg-slate-200/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSavingEdit}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold transition-colors disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2"
              >
                {isSavingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
            </form>
          </div>
        </div>
      )}

      {/* Dialog Konfirmasi Hapus Laporan (2-Step) */}
      {deleteTarget && (
        <div
          onMouseDown={handleDeleteBackdrop}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-report-title"
        >
          <div
            ref={deleteDialogRef}
            className="bg-[#F8FAFC] rounded-2xl max-w-sm w-full p-5 border border-slate-200 flex flex-col gap-3 text-left shadow-xl"
          >
            <h3 id="delete-report-title" className="text-sm font-bold text-[#14261B]">
              Hapus Laporan Ini?
            </h3>
            <p className="text-xs text-[#44574B] leading-relaxed">
              Laporan <strong>{deleteTarget.title}</strong> beserta foto dan riwayat klaim tertunda akan dihapus permanen dan tidak dapat dipulihkan.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                disabled={isDeletingReport}
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-[#44574B] hover:bg-slate-200/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeletingReport}
                onClick={() => void handleConfirmDeleteReport()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#B3261E] hover:bg-[#8C1D18] text-white text-xs font-bold transition-colors disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B3261E] focus-visible:ring-offset-2"
              >
                {isDeletingReport ? 'Menghapus...' : 'Ya, Hapus Laporan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

export default ProfilePage
