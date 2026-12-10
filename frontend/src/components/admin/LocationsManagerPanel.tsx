import React, { useState, useMemo } from 'react'
import { Printer, QrCode, Pencil, Trash2, Search, ShieldCheck, Plus } from 'lucide-react'
import type { HierarchyBuilding } from '../../services/locationService'
import {
  LocationCreateForms,
  EditRoomModal,
  DeleteRoomModal,
  type DeleteRoomTarget,
  type EditRoomState,
} from './locations/LocationFormModals'
import {
  QrStickerPrintModal,
  type BatchStickerState,
  type SelectedStickerRoom,
} from './locations/QrStickerPrintModal'

interface LocationsManagerPanelProps {
  buildings: HierarchyBuilding[]
  isLoading: boolean
  onRefresh: () => Promise<void>
}

export const LocationsManagerPanel: React.FC<LocationsManagerPanelProps> = ({
  buildings,
  isLoading,
  onRefresh,
}) => {
  const [search, setSearch] = useState('')
  const [onlySecurity, setOnlySecurity] = useState(false)
  const [activeForm, setActiveForm] = useState<'none' | 'building' | 'floor' | 'room'>('none')
  const [editRoom, setEditRoom] = useState<EditRoomState | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DeleteRoomTarget | null>(null)
  const [stickerRoom, setStickerRoom] = useState<SelectedStickerRoom | null>(null)
  const [batchStickers, setBatchStickers] = useState<BatchStickerState | null>(null)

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
                (r.qrCodeToken ?? '').toLowerCase().includes(q) ||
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

  const handleStartEditRoom = (
    buildingId: string,
    floorId: string,
    room: HierarchyBuilding['floors'][number]['rooms'][number]
  ) => {
    setEditRoom({
      id: room.id,
      buildingId,
      floorId,
      name: room.name,
      isSecurity: room.isSecurity,
      coords:
        typeof room.latitude === 'number' && typeof room.longitude === 'number'
          ? { lat: room.latitude, lng: room.longitude }
          : null,
    })
  }

  return (
    <div className="flex flex-col gap-4 text-left">
      {/* Toolbar & Quick Create Actions */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_2px_8px_rgba(20,38,27,0.03)] flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Search & Filter */}
          <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-[#44574B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari ruangan, gedung, atau token..."
                aria-label="Cari ruangan, gedung, atau token QR"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2 text-xs font-medium text-[#14261B] placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#155E38]/20 focus:border-[#155E38]"
              />
            </div>

            <button
              type="button"
              aria-pressed={onlySecurity}
              onClick={() => setOnlySecurity((prev) => !prev)}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                onlySecurity
                  ? 'bg-[#E4F1E8] text-[#0F4A2C] border-[#155E38]/40'
                  : 'bg-white text-[#44574B] border-slate-200 hover:bg-slate-50 hover:text-[#14261B]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
              <span>Hanya Pos Satpam</span>
            </button>
          </div>

          <div className="hidden lg:block w-px h-7 bg-slate-200 shrink-0" aria-hidden="true" />

          {/* CRUD Create Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveForm(activeForm === 'building' ? 'none' : 'building')}
              aria-expanded={activeForm === 'building'}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                activeForm === 'building'
                  ? 'bg-[#E4F1E8] text-[#0F4A2C] border-[#155E38]'
                  : 'bg-slate-50 text-[#14261B] border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Gedung</span>
            </button>
            <button
              type="button"
              disabled={buildings.length === 0}
              onClick={() => setActiveForm(activeForm === 'floor' ? 'none' : 'floor')}
              aria-expanded={activeForm === 'floor'}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] ${
                activeForm === 'floor'
                  ? 'bg-[#E4F1E8] text-[#0F4A2C] border-[#155E38]'
                  : 'bg-slate-50 text-[#14261B] border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lantai</span>
            </button>
            <button
              type="button"
              disabled={buildings.length === 0}
              onClick={() => setActiveForm(activeForm === 'room' ? 'none' : 'room')}
              aria-expanded={activeForm === 'room'}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] focus-visible:ring-offset-1 ${
                activeForm === 'room'
                  ? 'bg-[#0F4A2C] text-white ring-2 ring-[#155E38]/30'
                  : 'bg-[#155E38] hover:bg-[#0F4A2C] text-white'
              }`}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ruangan / Pos</span>
            </button>
          </div>
        </div>

        {/* Inline Create Forms */}
        <LocationCreateForms
          activeForm={activeForm}
          buildings={buildings}
          onClose={() => setActiveForm('none')}
          onRefresh={onRefresh}
        />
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
          {filteredBuildings.map((building) => {
            const buildingRooms: SelectedStickerRoom[] = building.floors.flatMap((floor) =>
              floor.rooms.map((room) => ({
                buildingCode: building.code,
                buildingName: building.name,
                floorNumber: floor.number,
                roomName: room.name,
                isSecurity: room.isSecurity,
                qrCodeToken: room.qrCodeToken ?? '',
              }))
            )

            return (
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
                  <button
                    type="button"
                    disabled={buildingRooms.length === 0}
                    onClick={() => {
                      setBatchStickers({
                        title: `${building.code} — ${building.name}`,
                        subtitle: `${building.floors.length} lantai · ${buildingRooms.length} titik`,
                        rooms: buildingRooms,
                      })
                    }}
                    className="min-h-[44px] px-3.5 py-1.5 rounded-xl border border-[#155E38]/30 bg-[#E4F1E8] hover:bg-[#D5E9DC] text-xs font-bold text-[#0F4A2C] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38] disabled:opacity-40 disabled:cursor-not-allowed shrink-0 tabular-nums"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
                    <span>Cetak Stiker ({buildingRooms.length})</span>
                  </button>
                </div>

                {building.floors.length === 0 ? (
                  <p className="text-xs text-[#44574B]">Belum ada lantai pada gedung ini.</p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {building.floors.map((floor) => (
                      <div key={floor.id} className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-xs font-bold text-[#44574B] uppercase tracking-wider">
                            Lantai {floor.number}
                          </span>
                          <span className="text-xs text-[#44574B] tabular-nums">
                            {floor.rooms.length} titik
                          </span>
                        </div>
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

                              <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setStickerRoom({
                                      buildingCode: building.code,
                                      buildingName: building.name,
                                      floorNumber: floor.number,
                                      roomName: room.name,
                                      isSecurity: room.isSecurity,
                                      qrCodeToken: room.qrCodeToken ?? '',
                                    })
                                  }
                                  className="min-h-[44px] px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#14261B] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
                                >
                                  <QrCode className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
                                  <span>Stiker QR</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStartEditRoom(building.id, floor.id, room)}
                                  aria-label={`Edit ${room.name}`}
                                  className="min-h-[44px] px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#14261B] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E38]"
                                >
                                  <Pencil className="w-3.5 h-3.5 text-[#155E38]" aria-hidden="true" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      id: room.id,
                                      name: room.name,
                                      floorNumber: floor.number,
                                      buildingName: building.name,
                                    })
                                  }
                                  aria-label={`Hapus ${room.name}`}
                                  className="min-h-[44px] px-3 py-1.5 rounded-xl border border-red-200 hover:bg-red-50 text-xs font-semibold text-[#B3261E] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B3261E]"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Hapus</span>
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
            )
          })}
        </div>
      )}

      <EditRoomModal
        buildings={buildings}
        editRoom={editRoom}
        onChange={setEditRoom}
        onRefresh={onRefresh}
      />

      <DeleteRoomModal
        deleteTarget={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={async (deletedId) => {
          if (editRoom?.id === deletedId) {
            setEditRoom(null)
          }
          setDeleteTarget(null)
          await onRefresh()
        }}
      />

      <QrStickerPrintModal
        stickerRoom={stickerRoom}
        onCloseSticker={() => setStickerRoom(null)}
        batchStickers={batchStickers}
        onCloseBatch={() => setBatchStickers(null)}
      />
    </div>
  )
}
