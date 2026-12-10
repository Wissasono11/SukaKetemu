import React, { useState } from 'react'
import { sileo } from 'sileo'
import type { ItemCategory, UserReportItem } from '../../types/lostFound'
import { updateMyReport } from '../../services/reportService'
import { ModalShell } from '../common/ModalShell'

const REPORT_CATEGORY_OPTIONS: { value: Exclude<ItemCategory, 'all'>; label: string }[] = [
  { value: 'elektronik', label: 'Elektronik' },
  { value: 'dokumen', label: 'Dokumen / KTM' },
  { value: 'tas', label: 'Tas / Dompet' },
  { value: 'botol', label: 'Botol Minum' },
  { value: 'ibadah', label: 'Perlengkapan Ibadah' },
  { value: 'lainnya', label: 'Lainnya' },
]

interface EditReportModalProps {
  report: UserReportItem | null
  onClose: () => void
  onSaved: () => Promise<void> | void
}

export const EditReportModal: React.FC<EditReportModalProps> = ({
  report,
  onClose,
  onSaved,
}) => {
  const [isSaving, setIsSaving] = useState(false)

  return (
    <ModalShell
      isOpen={Boolean(report)}
      onClose={() => {
        if (!isSaving) onClose()
      }}
      title="Edit Laporan"
      subtitle="Perbarui informasi laporan agar lebih akurat untuk pencocokan."
      titleId="edit-report-title"
      closeLabel="Tutup modal edit laporan"
      maxWidthClass="max-w-md"
    >
      {report && (
        <EditReportForm
          key={report.id}
          report={report}
          isSaving={isSaving}
          setIsSaving={setIsSaving}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </ModalShell>
  )
}

interface EditReportFormProps {
  report: UserReportItem
  isSaving: boolean
  setIsSaving: React.Dispatch<React.SetStateAction<boolean>>
  onClose: () => void
  onSaved: () => Promise<void> | void
}

const EditReportForm: React.FC<EditReportFormProps> = ({
  report,
  isSaving,
  setIsSaving,
  onClose,
  onSaved,
}) => {
  const [title, setTitle] = useState(report.title)
  const [description, setDescription] = useState(report.description ?? '')
  const [category, setCategory] = useState<Exclude<ItemCategory, 'all'>>(
    report.category === 'all' ? 'lainnya' : report.category
  )
  const [finderContact, setFinderContact] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedTitle = title.trim()
    if (trimmedTitle.length < 3) {
      sileo.error({ title: 'Judul laporan minimal 3 karakter' })
      return
    }
    setIsSaving(true)
    try {
      await updateMyReport(report.id, {
        title: trimmedTitle,
        description: description.trim() || null,
        category,
        ...(report.type === 'found' &&
        report.custody === 'dibawa_penemu' &&
        finderContact.trim()
          ? { finderContact: finderContact.trim() }
          : {}),
      })
      sileo.success({ title: 'Laporan berhasil diperbarui' })
      onClose()
      await onSaved()
    } catch (err) {
      sileo.error({
        title: 'Gagal memperbarui laporan',
        description: err instanceof Error ? err.message : 'Coba beberapa saat lagi.',
      })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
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
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#14261B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-report-category" className="text-xs font-bold text-[#14261B]">
          Kategori
        </label>
        <select
          id="edit-report-category"
          value={category}
          onChange={(e) => setCategory(e.target.value as Exclude<ItemCategory, 'all'>)}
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
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Tambahkan ciri fisik atau detail lokasi..."
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#14261B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
        />
      </div>

      {report.type === 'found' && report.custody === 'dibawa_penemu' && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-report-contact" className="text-xs font-bold text-[#14261B]">
            Kontak Penemu (Opsional)
          </label>
          <input
            id="edit-report-contact"
            type="text"
            maxLength={50}
            value={finderContact}
            onChange={(e) => setFinderContact(e.target.value)}
            placeholder="Isi untuk memperbarui nomor WhatsApp/kontak"
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#14261B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
          />
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
        <button
          type="button"
          disabled={isSaving}
          onClick={onClose}
          className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-[#44574B] hover:bg-slate-200/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold transition-colors disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-2"
        >
          {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
        </button>
      </div>
    </form>
  )
}
