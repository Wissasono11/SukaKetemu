import React, { useState, useMemo, useRef } from 'react'
import { sileo } from 'sileo'
import { QRCodeSVG } from 'qrcode.react'
import { X, Printer, Copy, Download, QrCode, MapPin } from 'lucide-react'
import type { HierarchyBuilding } from '../../services/locationService'
import { createBuilding, createFloor, createRoom } from '../../services/adminService'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard'
import { LocationMapPicker, type MapCoordinates } from './LocationMapPicker'

interface LocationsManagerPanelProps {
  buildings: HierarchyBuilding[]
  isLoading: boolean
  onRefresh: () => Promise<void>
}

interface SelectedStickerRoom {
  buildingCode: string
  buildingName: string
  floorNumber: number
  roomName: string
  isSecurity: boolean
  qrCodeToken: string
}

export const LocationsManagerPanel: React.FC<LocationsManagerPanelProps> = ({
  buildings,
  isLoading,
  onRefresh,
}) => {
  const [search, setSearch] = useState('')
  const [onlySecurity, setOnlySecurity] = useState(false)
  const [activeForm, setActiveForm] = useState<'none' | 'building' | 'floor' | 'room'>('none')
  const [isSaving, setIsSaving] = useState(false)

  // Form states
  const [buildingCode, setBuildingCode] = useState('')
  const [buildingName, setBuildingName] = useState('')
  const [floorBuildingId, setFloorBuildingId] = useState('')
  const [floorNumber, setFloorNumber] = useState('1')
  const [roomBuildingId, setRoomBuildingId] = useState('')
  const [roomFloorId, setRoomFloorId] = useState('')
  const [roomName, setRoomName] = useState('')
  const [roomIsSecurity, setRoomIsSecurity] = useState(false)
  const [roomCoords, setRoomCoords] = useState<MapCoordinates | null>(null)

  // QR Sticker modal
  const [stickerRoom, setStickerRoom] = useState<SelectedStickerRoom | null>(null)
  const qrWrapperRef = useRef<HTMLDivElement>(null)
  const { copy } = useCopyToClipboard()
  const { containerRef, handleBackdropMouseDown } = useDialogA11y(
    Boolean(stickerRoom),
    () => setStickerRoom(null)
  )

  const selectedRoomBuilding = useMemo(
    () => buildings.find((b) => b.id === (roomBuildingId || buildings[0]?.id)),
    [buildings, roomBuildingId]
  )

  const availableFloors = selectedRoomBuilding?.floors ?? []

  const filteredBuildings = useMemo(() => {
    const q = search.trim().toLowerCase()
    return buildings
      .map((b) => {
        const floors = b.floors
          .map((f) => {
            const rooms = f.rooms.filter((r) => {
              if (onlySecurity && !r.isSecurity) return false
              if (!q) return true
              return (
                r.name.toLowerCase().includes(q) ||
                r.qrCodeToken.toLowerCase().includes(q) ||
                b.name.toLowerCase().includes(q) ||
                b.code.toLowerCase().includes(q)
              )
            })
            return { ...f, rooms }
          })
          .filter((f) => f.rooms.length > 0 || (!onlySecurity && !q))
        return { ...b, floors }
      })
      .filter((b) => b.floors.length > 0 || (!onlySecurity && !q))
  }, [buildings, search, onlySecurity])

  const handleCreateBuilding = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!buildingCode.trim() || !buildingName.trim()) return
    setIsSaving(true)
    try {
      const res = await createBuilding({
        code: buildingCode.trim().toUpperCase(),
        name: buildingName.trim(),
      })
      setBuildingCode('')
      setBuildingName('')
      setActiveForm('none')
      sileo.success({ title: res.message })
      await onRefresh()
    } catch (err) {
      sileo.error({
        title: 'Gagal menambah gedung',
        description: err instanceof Error ? err.message : 'Periksa input gedung.',
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleCreateFloor = async (e: React.FormEvent) => {
    e.preventDefault()
    const targetBuildingId = floorBuildingId || buildings[0]?.id
    if (!targetBuildingId) return
    setIsSaving(true)
    try {
      const res = await createFloor({
        buildingId: targetBuildingId,
        number: Number(floorNumber),
      })
      setActiveForm('none')
      sileo.success({ title: res.message })
      await onRefresh()
    } catch (err) {
      sileo.error({
        title: 'Gagal menambah lantai',
        description: err instanceof Error ? err.message : 'Periksa nomor lantai.',
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault()
    const targetFloorId = roomFloorId || availableFloors[0]?.id
    if (!targetFloorId || !roomName.trim()) return
    setIsSaving(true)
    try {
      const res = await createRoom({
        floorId: targetFloorId,
        name: roomName.trim(),
        isSecurity: roomIsSecurity,
        ...(roomCoords
          ? { latitude: roomCoords.lat, longitude: roomCoords.lng }
          : {}),
      })
      setRoomName('')
      setRoomIsSecurity(false)
      setRoomCoords(null)
      setActiveForm('none')
      sileo.success({
        title: res.message,
        description: `Token QR: ${res.data.qrCodeToken}`,
      })
      await onRefresh()
    } catch (err) {
      sileo.error({
        title: 'Gagal menambah ruangan / pos',
        description: err instanceof Error ? err.message : 'Periksa data ruangan.',
      })
    } finally {
      setIsSaving(false)
    }
  }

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
    <div className="flex flex-col gap-4 text-left">
      {/* Toolbar & Quick Create Actions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col gap-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveForm(activeForm === 'building' ? 'none' : 'building')}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                activeForm === 'building'
                  ? 'bg-[#155E38] text-white border-[#155E38]'
                  : 'bg-white text-[#14261B] border-slate-200 hover:bg-slate-50'
              }`}
            >
              + Gedung
            </button>
            <button
              type="button"
              disabled={buildings.length === 0}
              onClick={() => setActiveForm(activeForm === 'floor' ? 'none' : 'floor')}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                activeForm === 'floor'
                  ? 'bg-[#155E38] text-white border-[#155E38]'
                  : 'bg-white text-[#14261B] border-slate-200 hover:bg-slate-50'
              }`}
            >
              + Lantai
            </button>
            <button
              type="button"
              disabled={buildings.length === 0}
              onClick={() => setActiveForm(activeForm === 'room' ? 'none' : 'room')}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                activeForm === 'room'
                  ? 'bg-[#155E38] text-white border-[#155E38]'
                  : 'bg-white text-[#14261B] border-slate-200 hover:bg-slate-50'
              }`}
            >
              + Ruangan / Pos
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari ruangan, gedung, atau token..."
              className="min-h-[44px] w-full sm:w-64 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#14261B] placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
            />
            <button
              type="button"
              aria-pressed={onlySecurity}
              onClick={() => setOnlySecurity((prev) => !prev)}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                onlySecurity
                  ? 'bg-[#E4F1E8] text-[#0F4A2C] border-[#155E38]/30'
                  : 'bg-white text-[#44574B] border-slate-200 hover:bg-slate-50'
              }`}
            >
              Hanya Pos Satpam
            </button>
          </div>
        </div>

        {/* Inline Form: Gedung */}
        {activeForm === 'building' && (
          <form
            onSubmit={handleCreateBuilding}
            className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-3 flex flex-col gap-1">
              <label htmlFor="bld-code" className="text-xs font-bold text-[#14261B]">
                Kode Gedung
              </label>
              <input
                id="bld-code"
                required
                minLength={2}
                maxLength={32}
                value={buildingCode}
                onChange={(e) => setBuildingCode(e.target.value)}
                placeholder="FST-B"
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#14261B]"
              />
            </div>
            <div className="sm:col-span-6 flex flex-col gap-1">
              <label htmlFor="bld-name" className="text-xs font-bold text-[#14261B]">
                Nama Gedung
              </label>
              <input
                id="bld-name"
                required
                minLength={3}
                maxLength={120}
                value={buildingName}
                onChange={(e) => setBuildingName(e.target.value)}
                placeholder="Gedung Fakultas Sains dan Teknologi"
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#14261B]"
              />
            </div>
            <button
              type="submit"
              disabled={isSaving}
              className="sm:col-span-3 min-h-[44px] rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold disabled:opacity-60"
            >
              {isSaving ? 'Menyimpan...' : 'Simpan Gedung'}
            </button>
          </form>
        )}

        {/* Inline Form: Lantai */}
        {activeForm === 'floor' && (
          <form
            onSubmit={handleCreateFloor}
            className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-6 flex flex-col gap-1">
              <label htmlFor="flr-bld" className="text-xs font-bold text-[#14261B]">
                Pilih Gedung
              </label>
              <select
                id="flr-bld"
                value={floorBuildingId || buildings[0]?.id || ''}
                onChange={(e) => setFloorBuildingId(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#14261B]"
              >
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3 flex flex-col gap-1">
              <label htmlFor="flr-num" className="text-xs font-bold text-[#14261B]">
                Nomor Lantai
              </label>
              <input
                id="flr-num"
                type="number"
                required
                min={-5}
                max={100}
                value={floorNumber}
                onChange={(e) => setFloorNumber(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#14261B] tabular-nums"
              />
            </div>
            <button
              type="submit"
              disabled={isSaving}
              className="sm:col-span-3 min-h-[44px] rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold disabled:opacity-60"
            >
              {isSaving ? 'Menyimpan...' : 'Simpan Lantai'}
            </button>
          </form>
        )}

        {/* Inline Form: Ruangan / Pos */}
        {activeForm === 'room' && (
          <form
            onSubmit={handleCreateRoom}
            className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-4 flex flex-col gap-1">
              <label htmlFor="rm-bld" className="text-xs font-bold text-[#14261B]">
                Gedung
              </label>
              <select
                id="rm-bld"
                value={roomBuildingId || buildings[0]?.id || ''}
                onChange={(e) => {
                  setRoomBuildingId(e.target.value)
                  setRoomFloorId('')
                }}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#14261B]"
              >
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2 flex flex-col gap-1">
              <label htmlFor="rm-flr" className="text-xs font-bold text-[#14261B]">
                Lantai
              </label>
              <select
                id="rm-flr"
                value={roomFloorId || availableFloors[0]?.id || ''}
                onChange={(e) => setRoomFloorId(e.target.value)}
                disabled={availableFloors.length === 0}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#14261B]"
              >
                {availableFloors.length === 0 ? (
                  <option value="">Belum ada lantai</option>
                ) : (
                  availableFloors.map((f) => (
                    <option key={f.id} value={f.id}>
                      Lantai {f.number}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="sm:col-span-4 flex flex-col gap-1">
              <label htmlFor="rm-name" className="text-xs font-bold text-[#14261B]">
                Nama Ruangan / Pos Satpam
              </label>
              <input
                id="rm-name"
                required
                minLength={2}
                maxLength={120}
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="Pos Satpam Sayap Timur"
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#14261B]"
              />
            </div>
            <div className="sm:col-span-2 flex items-center">
              <button
                type="submit"
                disabled={isSaving || availableFloors.length === 0}
                className="w-full min-h-[44px] rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold disabled:opacity-60"
              >
                {isSaving ? 'Menyimpan...' : 'Buat & QR'}
              </button>
            </div>
            <div className="sm:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1 items-stretch">
              <div className="lg:col-span-8">
                <LocationMapPicker value={roomCoords} onChange={setRoomCoords} />
              </div>
              <div className="lg:col-span-4 flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="flex flex-col gap-3">
                  <label className="inline-flex items-start gap-2 text-xs font-semibold text-[#14261B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={roomIsSecurity}
                      onChange={(e) => setRoomIsSecurity(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#155E38] rounded shrink-0"
                    />
                    <span>Tandai titik ini sebagai Pos Satpam (tujuan penitipan barang)</span>
                  </label>

                  <div className="border-t border-slate-200 pt-2.5 flex flex-col gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14261B]">
                      <MapPin className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
                      Titik Koordinat (Klik Peta)
                    </span>
                    <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
                      <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Latitude
                        </span>
                        <span className="text-xs font-mono font-semibold text-[#14261B] tabular-nums">
                          {roomCoords ? roomCoords.lat.toFixed(6) : 'Belum dipilih'}
                        </span>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Longitude
                        </span>
                        <span className="text-xs font-mono font-semibold text-[#14261B] tabular-nums">
                          {roomCoords ? roomCoords.lng.toFixed(6) : 'Belum dipilih'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {roomCoords && (
                  <button
                    type="button"
                    onClick={() => setRoomCoords(null)}
                    className="inline-flex items-center justify-center gap-1 min-h-[36px] rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-[#B3261E] hover:bg-red-50"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset Titik
                  </button>
                )}
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Daftar Hierarki Lokasi */}
      {isLoading ? (
        <div className="h-48 rounded-2xl border border-slate-200 bg-white" aria-busy="true" />
      ) : filteredBuildings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-[#44574B]">
          Tidak ada lokasi yang cocok dengan filter saat ini.
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredBuildings.map((building) => (
            <section
              key={building.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-[#14261B]">
                    {building.code} — {building.name}
                  </h3>
                  <p className="text-xs text-[#44574B] tabular-nums">
                    {building.floors.length} lantai
                  </p>
                </div>
              </div>

              {building.floors.length === 0 ? (
                <p className="text-xs text-[#44574B]">Belum ada lantai pada gedung ini.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {building.floors.map((floor) => (
                    <div key={floor.id} className="flex flex-col gap-2">
                      <span className="text-xs font-bold text-[#44574B] uppercase tracking-wider">
                        Lantai {floor.number}
                      </span>
                      {floor.rooms.length === 0 ? (
                        <p className="text-xs text-[#44574B]">Belum ada ruangan.</p>
                      ) : (
                        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
                          {floor.rooms.map((room) => (
                            <li
                              key={room.id}
                              className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <span className="text-xs font-bold text-[#14261B]">
                                  {room.name}
                                </span>
                                {room.isSecurity && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#E4F1E8] text-[#0F4A2C] text-xs font-semibold">
                                    Pos Satpam
                                  </span>
                                )}
                                <span className="font-mono text-xs text-[#44574B]">
                                  {room.qrCodeToken}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  setStickerRoom({
                                    buildingCode: building.code,
                                    buildingName: building.name,
                                    floorNumber: floor.number,
                                    roomName: room.name,
                                    isSecurity: room.isSecurity,
                                    qrCodeToken: room.qrCodeToken,
                                  })
                                }
                                className="self-start sm:self-auto min-h-[44px] px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#14261B] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
                              >
                                <QrCode className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
                                <span>Stiker QR</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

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
                onClick={() => setStickerRoom(null)}
                aria-label="Tutup Stiker QR"
                className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#44574B]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 p-5 flex flex-col items-center text-center gap-3 bg-white">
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
    </div>
  )
}
