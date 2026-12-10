import React, { useState } from 'react'
import { sileo } from 'sileo'
import type { UserReportItem } from '../../types/lostFound'
import { deleteMyReport } from '../../services/reportService'
import { ModalShell } from '../common/ModalShell'

interface DeleteReportModalProps {
  report: UserReportItem | null
  onClose: () => void
  onDeleted: () => Promise<void> | void
}

export const DeleteReportModal: React.FC<DeleteReportModalProps> = ({
  report,
  onClose,
  onDeleted,
}) => {
  const [isDeleting, setIsDeleting] = useState(false)

  const handleConfirmDelete = async () => {
    if (!report) return
    setIsDeleting(true)
    try {
      await deleteMyReport(report.id)
      sileo.success({ title: 'Laporan berhasil dihapus' })
      onClose()
      await onDeleted()
    } catch (err) {
      sileo.error({
        title: 'Gagal menghapus laporan',
        description: err instanceof Error ? err.message : 'Coba beberapa saat lagi.',
      })
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <ModalShell
      isOpen={Boolean(report)}
      onClose={() => {
        if (!isDeleting) onClose()
      }}
      title="Hapus Laporan Ini?"
      titleId="delete-report-title"
      closeLabel="Tutup dialog hapus laporan"
      maxWidthClass="max-w-sm"
    >
      {report && (
        <>
          <p className="text-xs text-[#44574B] leading-relaxed">
            Laporan <strong>{report.title}</strong> beserta foto dan riwayat klaim tertunda akan dihapus permanen dan tidak dapat dipulihkan.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              disabled={isDeleting}
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-[#44574B] hover:bg-slate-200/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void handleConfirmDelete()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#B3261E] hover:bg-[#8C1D18] text-white text-xs font-bold transition-colors disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B3261E] focus-visible:ring-offset-2"
            >
              {isDeleting ? 'Menghapus...' : 'Ya, Hapus Laporan'}
            </button>
          </div>
        </>
      )}
    </ModalShell>
  )
}
