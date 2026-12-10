import React, { useMemo, useState } from 'react'
import { sileo } from 'sileo'
import { MapPin, X } from 'lucide-react'
import type { HierarchyBuilding } from '../../../services/locationService'
import {
  createBuilding,
  createFloor,
  createRoom,
  deleteRoom,
  updateRoom,
} from '../../../services/adminService'
import { useDialogA11y } from '../../../hooks/useDialogA11y'
import { LocationMapPicker, type MapCoordinates } from '../LocationMapPicker'

export interface DeleteRoomTarget {
  id: string
  name: string
  floorNumber: number
  buildingName: string
}

export interface EditRoomState {
  id: string
  buildingId: string
  floorId: string
  name: string
  isSecurity: boolean
  coords: MapCoordinates | null
}

export const RoomCoordsSection: React.FC<{
  isSecurity: boolean
  onSecurityChange: (val: boolean) => void
  coords: MapCoordinates | null
  onCoordsChange: (coords: MapCoordinates | null) => void
}> = ({ isSecurity, onSecurityChange, coords, onCoordsChange }) => (
  <div className="sm:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1 items-stretch">
    <div className="lg:col-span-8">
      <LocationMapPicker value={coords} onChange={onCoordsChange} />
    </div>
    <div className="lg:col-span-4 flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex flex-col gap-3">
        <label className="inline-flex items-start gap-2 text-xs font-semibold text-[#14261B] cursor-pointer">
          <input
            type="checkbox"
            checked={isSecurity}
            onChange={(e) => onSecurityChange(e.target.checked)}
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
                {coords ? coords.lat.toFixed(6) : 'Belum dipilih'}
              </span>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Longitude
              </span>
              <span className="text-xs font-mono font-semibold text-[#14261B] tabular-nums">
                {coords ? coords.lng.toFixed(6) : 'Belum dipilih'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {coords && (
        <button
          type="button"
          onClick={() => onCoordsChange(null)}
          className="inline-flex items-center justify-center gap-1 min-h-[36px] rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-[#B3261E] hover:bg-red-50"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          Reset Titik
        </button>
      )}
    </div>
  </div>
)

interface LocationCreateFormsProps {
  activeForm: 'none' | 'building' | 'floor' | 'room'
  buildings: HierarchyBuilding[]
  onClose: () => void
  onRefresh: () => Promise<void>
}

export const LocationCreateForms: React.FC<LocationCreateFormsProps> = ({
  activeForm,
  buildings,
  onClose,
  onRefresh,
}) => {
  const [isSaving, setIsSaving] = useState(false)
  const [buildingCode, setBuildingCode] = useState('')
  const [buildingName, setBuildingName] = useState('')
  const [floorBuildingId, setFloorBuildingId] = useState('')
  const [floorNumber, setFloorNumber] = useState('1')
  const [roomBuildingId, setRoomBuildingId] = useState('')
  const [roomFloorId, setRoomFloorId] = useState('')
  const [roomName, setRoomName] = useState('')
  const [roomIsSecurity, setRoomIsSecurity] = useState(false)
  const [roomCoords, setRoomCoords] = useState<MapCoordinates | null>(null)

  const selectedRoomBuilding = useMemo(
    () => buildings.find((b) => b.id === (roomBuildingId || buildings[0]?.id)),
    [buildings, roomBuildingId]
  )
  const availableFloors = selectedRoomBuilding?.floors ?? []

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
      onClose()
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
      onClose()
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
      onClose()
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

  if (activeForm === 'building') {
    return (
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
    )
  }

  if (activeForm === 'floor') {
    return (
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
    )
  }

  if (activeForm === 'room') {
    return (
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
        <RoomCoordsSection
          isSecurity={roomIsSecurity}
          onSecurityChange={setRoomIsSecurity}
          coords={roomCoords}
          onCoordsChange={setRoomCoords}
        />
      </form>
    )
  }

  return null
}

interface EditRoomModalProps {
  buildings: HierarchyBuilding[]
  editRoom: EditRoomState | null
  onChange: React.Dispatch<React.SetStateAction<EditRoomState | null>>
  onRefresh: () => Promise<void>
}

export const EditRoomModal: React.FC<EditRoomModalProps> = ({
  buildings,
  editRoom,
  onChange,
  onRefresh,
}) => {
  const [isUpdating, setIsUpdating] = useState(false)

  const {
    containerRef: editDialogRef,
    handleBackdropMouseDown: handleEditBackdropMouseDown,
  } = useDialogA11y(Boolean(editRoom), () => {
    if (!isUpdating) onChange(null)
  })

  const selectedEditBuilding = useMemo(
    () => (editRoom ? buildings.find((b) => b.id === editRoom.buildingId) : undefined),
    [buildings, editRoom]
  )
  const editAvailableFloors = selectedEditBuilding?.floors ?? []

  const handleUpdateRoom = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editRoom || !editRoom.floorId || !editRoom.name.trim()) return
    setIsUpdating(true)
    try {
      const res = await updateRoom(editRoom.id, {
        floorId: editRoom.floorId,
        name: editRoom.name.trim(),
        isSecurity: editRoom.isSecurity,
        latitude: editRoom.coords ? editRoom.coords.lat : null,
        longitude: editRoom.coords ? editRoom.coords.lng : null,
      })
      onChange(null)
      sileo.success({ title: res.message })
      await onRefresh()
    } catch (err) {
      sileo.error({
        title: 'Gagal memperbarui ruangan / pos',
        description: err instanceof Error ? err.message : 'Periksa data ruangan.',
      })
    } finally {
      setIsUpdating(false)
    }
  }

  if (!editRoom) return null

  return (
    <div
      onMouseDown={handleEditBackdropMouseDown}
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-room-title"
    >
      <div
        ref={editDialogRef}
        className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-5 border border-slate-200 shadow-lg text-left"
      >
        <form onSubmit={handleUpdateRoom} className="flex flex-col gap-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 id="edit-room-title" className="text-sm font-bold text-[#14261B]">
              Edit Ruangan / Pos Satpam
            </h2>
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onChange(null)}
              aria-label="Tutup Modal Edit"
              className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#44574B] disabled:opacity-50"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-5 flex flex-col gap-1">
              <label htmlFor="edit-rm-bld" className="text-xs font-bold text-[#14261B]">
                Gedung
              </label>
              <select
                id="edit-rm-bld"
                value={editRoom.buildingId}
                onChange={(e) => {
                  const nextBuildingId = e.target.value
                  const nextFloors =
                    buildings.find((b) => b.id === nextBuildingId)?.floors ?? []
                  onChange((prev) =>
                    prev
                      ? {
                          ...prev,
                          buildingId: nextBuildingId,
                          floorId: nextFloors[0]?.id ?? '',
                        }
                      : null
                  )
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
            <div className="sm:col-span-3 flex flex-col gap-1">
              <label htmlFor="edit-rm-flr" className="text-xs font-bold text-[#14261B]">
                Lantai
              </label>
              <select
                id="edit-rm-flr"
                value={editRoom.floorId}
                onChange={(e) =>
                  onChange((prev) => (prev ? { ...prev, floorId: e.target.value } : null))
                }
                disabled={editAvailableFloors.length === 0}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#14261B]"
              >
                {editAvailableFloors.length === 0 ? (
                  <option value="">Belum ada lantai</option>
                ) : (
                  editAvailableFloors.map((f) => (
                    <option key={f.id} value={f.id}>
                      Lantai {f.number}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="sm:col-span-4 flex flex-col gap-1">
              <label htmlFor="edit-rm-name" className="text-xs font-bold text-[#14261B]">
                Nama Ruangan / Pos Satpam
              </label>
              <input
                id="edit-rm-name"
                required
                minLength={2}
                maxLength={120}
                value={editRoom.name}
                onChange={(e) =>
                  onChange((prev) => (prev ? { ...prev, name: e.target.value } : null))
                }
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#14261B]"
              />
            </div>

            <RoomCoordsSection
              isSecurity={editRoom.isSecurity}
              onSecurityChange={(val) =>
                onChange((prev) => (prev ? { ...prev, isSecurity: val } : null))
              }
              coords={editRoom.coords}
              onCoordsChange={(coords) =>
                onChange((prev) => (prev ? { ...prev, coords } : null))
              }
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onChange(null)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#14261B] disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isUpdating || editAvailableFloors.length === 0}
              className="min-h-[44px] px-4 rounded-xl bg-[#155E38] hover:bg-[#0F4A2C] text-white text-xs font-bold disabled:opacity-60"
            >
              {isUpdating ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

interface DeleteRoomModalProps {
  deleteTarget: DeleteRoomTarget | null
  onClose: () => void
  onDeleted: (deletedId: string) => Promise<void>
}

export const DeleteRoomModal: React.FC<DeleteRoomModalProps> = ({
  deleteTarget,
  onClose,
  onDeleted,
}) => {
  const [isDeleting, setIsDeleting] = useState(false)

  const {
    containerRef: deleteDialogRef,
    handleBackdropMouseDown: handleDeleteBackdropMouseDown,
  } = useDialogA11y(Boolean(deleteTarget), () => {
    if (!isDeleting) onClose()
  })

  const handleConfirmDeleteRoom = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)
    try {
      const res = await deleteRoom(deleteTarget.id)
      const deletedId = deleteTarget.id
      sileo.success({ title: res.message })
      await onDeleted(deletedId)
    } catch (err) {
      sileo.error({
        title: 'Gagal menghapus ruangan / pos',
        description: err instanceof Error ? err.message : 'Coba lagi nanti.',
      })
    } finally {
      setIsDeleting(false)
    }
  }

  if (!deleteTarget) return null

  return (
    <div
      onMouseDown={handleDeleteBackdropMouseDown}
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-room-title"
    >
      <div
        ref={deleteDialogRef}
        className="bg-white rounded-2xl max-w-sm w-full p-5 border border-slate-200 shadow-lg flex flex-col gap-4 text-left"
      >
        <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100">
          <h2 id="delete-room-title" className="text-sm font-bold text-[#14261B]">
            Hapus Ruangan / Pos?
          </h2>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            aria-label="Tutup Konfirmasi Hapus"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#44574B] disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs text-[#44574B] leading-relaxed">
          Anda yakin ingin menghapus{' '}
          <strong className="text-[#14261B]">{deleteTarget.name}</strong> (Lantai{' '}
          {deleteTarget.floorNumber}, {deleteTarget.buildingName})? Token QR terkait tidak akan
          berlaku lagi.
        </p>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#14261B] disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleConfirmDeleteRoom}
            className="min-h-[44px] px-4 rounded-xl bg-[#B3261E] hover:bg-[#931E17] text-white text-xs font-bold disabled:opacity-60"
          >
            {isDeleting ? 'Menghapus...' : 'Hapus Ruangan'}
          </button>
        </div>
      </div>
    </div>
  )
}
