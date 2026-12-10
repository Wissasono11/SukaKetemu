import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { sileo } from 'sileo'
import { QRCodeSVG } from 'qrcode.react'
import { Copy, Download, Printer, ShieldCheck, X } from 'lucide-react'
import { useDialogA11y } from '../../../hooks/useDialogA11y'
import { useCopyToClipboard } from '../../../hooks/useCopyToClipboard'

export interface SelectedStickerRoom {
  buildingCode: string
  buildingName: string
  floorNumber: number
  roomName: string
  isSecurity: boolean
  qrCodeToken: string
}

export interface BatchStickerState {
  title: string
  subtitle: string
  rooms: SelectedStickerRoom[]
}

export const BatchStickerCard: React.FC<{ room: SelectedStickerRoom }> = ({ room }) => (
  <div className="break-inside-avoid rounded-xl border border-slate-200 p-4 flex flex-col items-center text-center gap-2.5 bg-white">
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      <span className="text-[11px] font-bold uppercase tracking-wider text-[#155E38]">
        SukaKetemu FST UIN Suka
      </span>
      {room.isSecurity && (
        <span className="px-2 py-0.5 rounded-md bg-[#E4F1E8] text-[#0F4A2C] text-[10px] font-bold inline-flex items-center gap-1">
          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
          Pos Satpam
        </span>
      )}
    </div>
    <div className="p-2 bg-white border border-slate-100 rounded-xl">
      <QRCodeSVG
        value={room.qrCodeToken}
        size={140}
        level="M"
        fgColor="#14261B"
      />
    </div>
    <div className="flex flex-col gap-0.5 min-w-0 w-full">
      <span className="text-sm font-bold text-[#14261B] break-words">{room.roomName}</span>
      <span className="text-xs text-[#44574B] break-words">
        {room.buildingCode} · {room.buildingName} · Lantai {room.floorNumber}
      </span>
      <span className="font-mono text-xs font-bold text-[#155E38] mt-0.5 break-all">
        {room.qrCodeToken}
      </span>
    </div>
  </div>
)

interface QrStickerPrintModalProps {
  stickerRoom: SelectedStickerRoom | null
  onCloseSticker: () => void
  batchStickers: BatchStickerState | null
  onCloseBatch: () => void
}

export const QrStickerPrintModal: React.FC<QrStickerPrintModalProps> = ({
  stickerRoom,
  onCloseSticker,
  batchStickers,
  onCloseBatch,
}) => {
  const [batchFloorFilter, setBatchFloorFilter] = useState<number | 'ALL'>('ALL')
  const [batchOnlySecurity, setBatchOnlySecurity] = useState(false)

  useEffect(() => {
    if (batchStickers) {
      setBatchFloorFilter('ALL')
      setBatchOnlySecurity(false)
    }
  }, [batchStickers])

  const batchFloorNumbers = useMemo(() => {
    if (!batchStickers) return []
    return Array.from(new Set(batchStickers.rooms.map((r) => r.floorNumber))).sort(
      (a, b) => a - b
    )
  }, [batchStickers])

  const filteredBatchRooms = useMemo(() => {
    if (!batchStickers) return []
    return batchStickers.rooms.filter((room) => {
      if (batchFloorFilter !== 'ALL' && room.floorNumber !== batchFloorFilter) return false
      if (batchOnlySecurity && !room.isSecurity) return false
      return true
    })
  }, [batchStickers, batchFloorFilter, batchOnlySecurity])

  const qrWrapperRef = useRef<HTMLDivElement>(null)
  const { copy } = useCopyToClipboard()
  const { containerRef, handleBackdropMouseDown } = useDialogA11y(
    Boolean(stickerRoom),
    onCloseSticker
  )
  const {
    containerRef: batchDialogRef,
    handleBackdropMouseDown: handleBatchBackdropMouseDown,
  } = useDialogA11y(Boolean(batchStickers), onCloseBatch)

  const handleDownloadStickerSvg = () => {
    if (!stickerRoom || !qrWrapperRef.current) return
    const svg = qrWrapperRef.current.querySelector('svg')
    if (!svg) return
    const serializer = new XMLSerializer()
    const blob = new Blob([serializer.serializeToString(svg)], {
      type: 'image/svg+xml;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${stickerRoom.qrCodeToken}.svg`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      {/* Modal Pratinjau & Cetak Stiker QR Checkpoint */}
      {stickerRoom && (
        <div
          onMouseDown={handleBackdropMouseDown}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-sticker-title"
        >
          <div
            ref={containerRef}
            className="bg-white rounded-2xl max-w-sm w-full p-5 border border-slate-200 shadow-lg flex flex-col gap-4 text-left"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 id="qr-sticker-title" className="text-sm font-bold text-[#14261B]">
                Stiker QR Checkpoint
              </h2>
              <button
                type="button"
                onClick={onCloseSticker}
                aria-label="Tutup Stiker QR"
                className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#44574B]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="qr-sticker-print rounded-xl border border-slate-200 p-5 flex flex-col items-center text-center gap-3 bg-white">
              <span className="text-xs font-bold uppercase tracking-wider text-[#155E38]">
                SukaKetemu FST UIN Suka
              </span>
              <div ref={qrWrapperRef} className="p-2 bg-white border border-slate-100 rounded-xl">
                <QRCodeSVG
                  value={stickerRoom.qrCodeToken}
                  size={176}
                  level="M"
                  fgColor="#14261B"
                />
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-bold text-[#14261B]">{stickerRoom.roomName}</span>
                <span className="text-xs text-[#44574B]">
                  Lantai {stickerRoom.floorNumber} · {stickerRoom.buildingName}
                </span>
                <span className="font-mono text-xs font-bold text-[#155E38] mt-1">
                  {stickerRoom.qrCodeToken}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={async () => {
                  const ok = await copy(stickerRoom.qrCodeToken)
                  if (ok) sileo.success({ title: 'Token QR disalin' })
                }}
                className="min-h-[44px] px-2.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#14261B] inline-flex items-center justify-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Salin</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadStickerSvg}
                className="min-h-[44px] px-2.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#14261B] inline-flex items-center justify-center gap-1"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>SVG</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] px-2.5 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-xs font-bold text-white inline-flex items-center justify-center gap-1"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cetak</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Pratinjau & Cetak Batch Stiker QR */}
      {batchStickers && (
        <>
          <div
            onMouseDown={handleBatchBackdropMouseDown}
            className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="batch-qr-title"
          >
            <div
              ref={batchDialogRef}
              className="bg-white rounded-t-3xl sm:rounded-2xl max-w-2xl w-full max-h-[90vh] p-5 border border-slate-200 shadow-lg flex flex-col gap-4 text-left"
            >
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 shrink-0">
                <div className="min-w-0">
                  <h2 id="batch-qr-title" className="text-sm font-bold text-[#14261B] truncate">
                    Cetak Stiker QR — {batchStickers.title}
                  </h2>
                  <p className="text-xs text-[#44574B] tabular-nums">{batchStickers.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={onCloseBatch}
                  aria-label="Tutup Pratinjau Cetak QR"
                  className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#44574B] shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Filter Lantai & Pos Satpam sebelum Cetak */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-pressed={batchFloorFilter === 'ALL'}
                  onClick={() => setBatchFloorFilter('ALL')}
                  className={`min-h-[44px] px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                    batchFloorFilter === 'ALL'
                      ? 'bg-[#155E38] border-[#155E38] text-white'
                      : 'bg-slate-50 border-slate-200 text-[#44574B] hover:bg-white'
                  }`}
                >
                  Semua Lantai ({batchStickers.rooms.length})
                </button>
                {batchFloorNumbers.map((num) => (
                  <button
                    key={num}
                    type="button"
                    aria-pressed={batchFloorFilter === num}
                    onClick={() => setBatchFloorFilter(num)}
                    className={`min-h-[44px] px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                      batchFloorFilter === num
                        ? 'bg-[#155E38] border-[#155E38] text-white'
                        : 'bg-slate-50 border-slate-200 text-[#44574B] hover:bg-white'
                    }`}
                  >
                    Lantai {num}
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={batchOnlySecurity}
                  onClick={() => setBatchOnlySecurity((prev) => !prev)}
                  className={`min-h-[44px] px-3 py-1.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors ${
                    batchOnlySecurity
                      ? 'bg-[#E4F1E8] border-[#155E38]/40 text-[#0F4A2C]'
                      : 'bg-white border-slate-200 text-[#44574B] hover:bg-slate-50'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
                  <span>Hanya Pos Satpam</span>
                </button>
              </div>

              {filteredBatchRooms.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-[#44574B]">
                  Tidak ada stiker yang cocok dengan filter ini.
                </div>
              ) : (
                <div className="overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredBatchRooms.map((room) => (
                    <BatchStickerCard key={room.qrCodeToken} room={room} />
                  ))}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 pt-3 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={onCloseBatch}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#14261B]"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  disabled={filteredBatchRooms.length === 0}
                  onClick={() => window.print()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cetak ({filteredBatchRooms.length} Stiker)</span>
                </button>
              </div>
            </div>
          </div>

          {typeof document !== 'undefined' &&
            createPortal(
              <>
                <style>{`
                  @media print {
                    @page { size: A4; margin: 12mm; }
                    #root { display: none !important; }
                    .qr-batch-print-portal,
                    .qr-batch-print-portal * {
                      visibility: visible !important;
                    }
                  }
                `}</style>
                <div className="qr-batch-print-portal hidden print:grid print:grid-cols-2 print:gap-3">
                  {filteredBatchRooms.map((room) => (
                    <BatchStickerCard key={room.qrCodeToken} room={room} />
                  ))}
                </div>
              </>,
              document.body
            )}
        </>
      )}
    </>
  )
}
