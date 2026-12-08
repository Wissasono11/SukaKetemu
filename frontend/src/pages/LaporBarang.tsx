import React, { useEffect, useRef, useState } from 'react'
import { sileo } from 'sileo'
import type { ReportType } from '../types/lostFound'
import { LaporHeader } from '../components/lapor/LaporHeader'
import { OfflineStatusBanner } from '../components/common/OfflineStatusBanner'
import { LaporStepper } from '../components/lapor/LaporStepper'
import { WizardStep1 } from '../components/lapor/WizardStep1'
import { WizardStep2 } from '../components/lapor/WizardStep2'
import { WizardStep3 } from '../components/lapor/WizardStep3'
import { submitReport } from '../services/reportService'
import { isNetworkError } from '../services/apiClient'
import { enqueueOfflineReport } from '../services/offlineSyncService'
import { addMyReportFromSubmission } from '../services/userDataService'

export interface InitialReportLocation {
  gedung?: string
  lantai?: string
  ruangan?: string
  posSatpam?: string
}

interface LaporBarangProps {
  reportType: ReportType
  initialLocation?: InitialReportLocation
  onBack: () => void
  onSuccess?: () => void
}

export const LaporBarang: React.FC<LaporBarangProps> = ({
  reportType,
  initialLocation,
  onBack,
  onSuccess,
}) => {
  const isFound = reportType === 'found'
  const [currentStep, setCurrentStep] = useState(1)

  // Step 1 State
  const [photoUrl, setPhotoUrl] = useState('')
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [hasRefPhoto, setHasRefPhoto] = useState(false)
  const [isPrivacyBlur, setIsPrivacyBlur] = useState(false)
  const [timeLost, setTimeLost] = useState('')
  const [gedung, setGedung] = useState(initialLocation?.gedung || 'FST (Saintek)')
  const [lantai, setLantai] = useState(initialLocation?.lantai || 'Lantai 1')
  const [ruangan, setRuangan] = useState(
    initialLocation?.ruangan || (isFound ? 'Pos Satpam' : 'Lobby')
  )
  const [roomId, setRoomId] = useState<string | undefined>(undefined)
  const [custodyRoomId, setCustodyRoomId] = useState<string | undefined>(undefined)
  const [qrCheckpointCode, setQrCheckpointCode] = useState<string | undefined>(undefined)

  // Step 2 State
  const [category, setCategory] = useState('elektronik')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')

  // Step 3 State
  const [custodyStatus, setCustodyStatus] = useState<'satpam' | 'penemu'>('satpam')
  const [posSatpam, setPosSatpam] = useState(
    initialLocation?.posSatpam || 'Pos Satpam Utama Lobby FST'
  )
  const [secretFeature, setSecretFeature] = useState('')
  const [contactPhone, setContactPhone] = useState('')

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [isOfflineSaved, setIsOfflineSaved] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const navTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current)
      }
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmitting || isSuccess) return
    setSubmitError(null)

    if (title.trim().length < 3) {
      setSubmitError('Nama & merek barang minimal 3 karakter.')
      setCurrentStep(2)
      return
    }
    if (!isFound && secretFeature.trim().length < 5) {
      setSubmitError('Ciri rahasia pemilik wajib diisi minimal 5 karakter.')
      return
    }
    if (isFound && custodyStatus === 'penemu' && contactPhone.trim().length < 8) {
      setSubmitError('Masukkan nomor WhatsApp penemu agar pemilik dapat menghubungi setelah verifikasi.')
      return
    }

    setIsSubmitting(true)
    const reportPayload = {
      type: reportType,
      title: title.trim(),
      category,
      description: description.trim(),
      location: { gedung, lantai, ruangan },
      roomId,
      custodyRoomId: custodyStatus === 'satpam' ? custodyRoomId : undefined,
      qrCheckpointCode,
      custody: (custodyStatus === 'satpam' ? 'pos_satpam' : 'dibawa_penemu') as 'pos_satpam' | 'dibawa_penemu',
      posId: custodyStatus === 'satpam' ? posSatpam : undefined,
      secretFeature: secretFeature.trim() || undefined,
      contactPhone: contactPhone.trim() || undefined,
      timeLost: isFound ? undefined : timeLost.trim() || undefined,
      photoFile,
      isPrivacyBlur,
    }

    try {
      if (!navigator.onLine) {
        // Safe offline queue via Dexie.js (IndexedDB)
        const offlineId = await enqueueOfflineReport(reportPayload)
        await addMyReportFromSubmission(reportPayload, `OFFLINE-${offlineId}`)
        setIsOfflineSaved(true)
        setIsSuccess(true)
      } else {
        const res = await submitReport(reportPayload)
        await addMyReportFromSubmission(reportPayload, res.id)
        setIsOfflineSaved(false)
        setIsSuccess(true)
      }
      if (navTimerRef.current !== null) window.clearTimeout(navTimerRef.current)
      navTimerRef.current = window.setTimeout(() => {
        navTimerRef.current = null
        if (!navigator.onLine) {
          sileo.info({
            title: 'Tersimpan di antrean offline',
            description: 'Laporan akan otomatis terkirim saat koneksi kembali.',
          })
        } else {
          sileo.success({
            title: isFound ? 'Laporan temuan terbit' : 'Laporan kehilangan terbit',
            description: 'Civitas UIN SUKA kini dapat melihat laporan Anda di beranda.',
          })
        }
        if (onSuccess) onSuccess()
        else onBack()
      }, 1500)
    } catch (err) {
      if (navigator.onLine && !isNetworkError(err)) {
        const msg = err instanceof Error ? err.message : 'Gagal mengirim laporan ke server.'
        setSubmitError(msg)
        sileo.error({ title: 'Laporan ditolak server', description: msg })
        return
      }
      console.warn('Network submit failed, enqueueing to IndexedDB offline storage:', err)
      try {
        const offlineId = await enqueueOfflineReport(reportPayload)
        await addMyReportFromSubmission(reportPayload, `OFFLINE-${offlineId}`)
        setIsOfflineSaved(true)
        setIsSuccess(true)
        if (navTimerRef.current !== null) window.clearTimeout(navTimerRef.current)
        navTimerRef.current = window.setTimeout(() => {
          navTimerRef.current = null
          sileo.info({
            title: 'Disimpan ke antrean offline',
            description: 'Server belum terjangkau. Laporan aman di perangkat Anda.',
          })
          if (onSuccess) onSuccess()
          else onBack()
        }, 1500)
      } catch (dbErr) {
        console.error('Fatal Dexie error:', dbErr)
        sileo.error({
          title: 'Gagal menyimpan laporan',
          description: 'Penyimpanan perangkat bermasalah atau penuh. Coba kirim ulang.',
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const steps = isFound
    ? [
        { number: 1, title: 'Foto & Titik' },
        { number: 2, title: 'Detail Barang' },
        { number: 3, title: 'Posisi Fisik' },
      ]
    : [
        { number: 1, title: 'Waktu & Rute' },
        { number: 2, title: 'Detail Barang' },
        { number: 3, title: 'Kuis Rahasia' },
      ]

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#14261B] font-['Plus_Jakarta_Sans',sans-serif] flex flex-col">
      <main className="w-full max-w-md sm:max-w-xl lg:max-w-4xl mx-auto min-h-screen flex flex-col px-4 sm:px-6 lg:px-8 py-4 lg:py-8 gap-4 lg:gap-5">
        <OfflineStatusBanner />

        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start flex-1">
          {/* Kolom Kiri Desktop: Header + Stepper + Panduan Singkat */}
          <div className="lg:col-span-4 lg:sticky lg:top-6 flex flex-col gap-4">
            <LaporHeader
              isFound={isFound}
              onBack={currentStep > 1 ? () => setCurrentStep((prev) => prev - 1) : onBack}
              onClose={onBack}
            />

            <LaporStepper steps={steps} currentStep={currentStep} />

            <aside
              aria-label="Panduan Pengisian Laporan"
              className="hidden lg:flex flex-col gap-2.5 p-4 rounded-2xl bg-white border border-slate-200/90 text-left shadow-[0_2px_8px_rgba(20,38,27,0.03)]"
            >
              <h2 className="text-xs font-bold text-[#14261B]">
                {isFound ? 'Tips Pelaporan Penemu' : 'Tips Pelaporan Kehilangan'}
              </h2>
              <p className="text-xs text-[#44574B] leading-relaxed">
                {isFound
                  ? 'Foto temuan otomatis dapat disamarkan sesuai UU PDP No. 27/2022. Disarankan menitipkan barang ke Pos Satpam FST terdekat.'
                  : 'Cantumkan ciri khusus yang hanya Anda ketahui sebagai pemilik asli agar verifikasi klaim di Pos Satpam berjalan akurat.'}
              </p>
              <span className="text-xs font-semibold text-[#155E38]">
                Tersimpan otomatis lokal jika koneksi terputus
              </span>
            </aside>
          </div>

          {/* Kolom Kanan Desktop: Kartu Form Wizard */}
          <div className="lg:col-span-8 flex flex-col gap-4 lg:bg-white lg:rounded-2xl lg:border lg:border-slate-200 lg:p-6 lg:shadow-[0_2px_10px_rgba(20,38,27,0.03)]">
            {submitError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-[#B3261E]"
              >
                {submitError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex-1 flex flex-col justify-between gap-4">
              {currentStep === 1 && (
                <WizardStep1
                  isFound={isFound}
                  photoUrl={photoUrl}
                  onPhotoChange={setPhotoUrl}
                  photoFile={photoFile}
                  onPhotoFileChange={setPhotoFile}
                  hasRefPhoto={hasRefPhoto}
                  onHasRefPhotoChange={setHasRefPhoto}
                  isPrivacyBlur={isPrivacyBlur}
                  onPrivacyBlurToggle={setIsPrivacyBlur}
                  timeLost={timeLost}
                  onTimeLostChange={setTimeLost}
                  gedung={gedung}
                  onGedungChange={setGedung}
                  lantai={lantai}
                  onLantaiChange={setLantai}
                  ruangan={ruangan}
                  onRuanganChange={setRuangan}
                  onRoomIdChange={setRoomId}
                  onQrCheckpointChange={setQrCheckpointCode}
                  onNext={() => setCurrentStep(2)}
                />
              )}

              {currentStep === 2 && (
                <WizardStep2
                  isFound={isFound}
                  category={category}
                  onCategoryChange={setCategory}
                  title={title}
                  onTitleChange={setTitle}
                  description={description}
                  onDescriptionChange={setDescription}
                  onPrev={() => setCurrentStep(1)}
                  onNext={() => setCurrentStep(3)}
                />
              )}

              {currentStep === 3 && (
                <WizardStep3
                  isFound={isFound}
                  custodyStatus={custodyStatus}
                  onCustodyChange={setCustodyStatus}
                  posSatpam={posSatpam}
                  onPosSatpamChange={setPosSatpam}
                  onCustodyRoomIdChange={setCustodyRoomId}
                  secretFeature={secretFeature}
                  onSecretFeatureChange={setSecretFeature}
                  contactPhone={contactPhone}
                  onContactPhoneChange={setContactPhone}
                  isSubmitting={isSubmitting}
                  isSuccess={isSuccess}
                  isOfflineSaved={isOfflineSaved}
                  onPrev={() => setCurrentStep(2)}
                />
              )}
            </form>
          </div>
        </div>
      </main>
    </div>
  )
}

export default LaporBarang
