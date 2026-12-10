import { X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { DayName, SubjectSlot, SubjectStatus } from '../types/schedule';

interface EditSubjectModalProps {
  isOpen: boolean;
  day: DayName;
  editingSlot: SubjectSlot | null;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    subject: string;
    room: string;
    startTime: string;
    endTime: string;
    status: SubjectStatus;
    equipment: string[];
  }) => void;
}

const STATUS_OPTIONS: SubjectStatus[] = [
  'Terjadwal',
  'Berlangsung',
  'Berikutnya',
  'Siang',
  'Selesai',
  'Ekskul',
];

export function EditSubjectModal({
  isOpen,
  day,
  editingSlot,
  onClose,
  onSave,
}: EditSubjectModalProps) {
  const [subject, setSubject] = useState('');
  const [room, setRoom] = useState('');
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('08:30');
  const [status, setStatus] = useState<SubjectStatus>('Terjadwal');
  const [equipmentInput, setEquipmentInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingSlot) {
      setSubject(editingSlot.subject);
      setRoom(editingSlot.room);
      setStartTime(editingSlot.startTime);
      setEndTime(editingSlot.endTime);
      setStatus(editingSlot.status);
      setEquipmentInput(editingSlot.equipment.join(', '));
    } else {
      setSubject('');
      setRoom('Ruang 11-A');
      setStartTime('14:15');
      setEndTime('15:30');
      setStatus('Terjadwal');
      setEquipmentInput('');
    }
    setError(null);
  }, [isOpen, editingSlot]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) {
      setError('Nama mata pelajaran wajib diisi.');
      return;
    }
    if (!room.trim()) {
      setError('Ruangan wajib diisi.');
      return;
    }
    if (!startTime || !endTime || endTime <= startTime) {
      setError('Jam selesai harus lebih akhir dari jam mulai.');
      return;
    }

    const equipment = equipmentInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onSave({
      id: editingSlot?.id,
      subject: subject.trim(),
      room: room.trim(),
      startTime,
      endTime,
      status,
      equipment,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-subject-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-md bg-[#18181B] border border-[#27272A] rounded-xl p-6 flex flex-col gap-5 shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-[#27272A] pb-3">
          <h2 id="edit-subject-title" className="font-title text-[18px] font-semibold text-[#FAFAFA]">
            {editingSlot ? `Edit Mapel (${day})` : `Tambah Mapel (${day})`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal edit mapel"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#222226] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="subject-name" className="text-[13px] font-medium text-[#FAFAFA]">
              Mata Pelajaran
            </label>
            <input
              id="subject-name"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Contoh: Fisika"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[14px] text-[#FAFAFA] focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="start-time" className="text-[13px] font-medium text-[#FAFAFA]">
                Jam Mulai
              </label>
              <input
                id="start-time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[14px] text-[#FAFAFA] tabular-nums focus:outline-none focus:border-[#6366F1]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="end-time" className="text-[13px] font-medium text-[#FAFAFA]">
                Jam Selesai
              </label>
              <input
                id="end-time"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[14px] text-[#FAFAFA] tabular-nums focus:outline-none focus:border-[#6366F1]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="room-name" className="text-[13px] font-medium text-[#FAFAFA]">
                Ruangan
              </label>
              <input
                id="room-name"
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="Ruang 11-A"
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[14px] text-[#FAFAFA] focus:outline-none focus:border-[#6366F1]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="slot-status" className="text-[13px] font-medium text-[#FAFAFA]">
                Status
              </label>
              <select
                id="slot-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as SubjectStatus)}
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[14px] text-[#FAFAFA] focus:outline-none focus:border-[#6366F1]"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="equipment-list" className="text-[13px] font-medium text-[#FAFAFA]">
              Perlengkapan (pisahkan dengan koma)
            </label>
            <input
              id="equipment-list"
              type="text"
              value={equipmentInput}
              onChange={(e) => setEquipmentInput(e.target.value)}
              placeholder="Buku Paket, Penggaris"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[14px] text-[#FAFAFA] focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          {error && (
            <p role="alert" className="text-[13px] text-[#DE3730]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#222226] border border-[#27272A] text-[#FAFAFA] hover:bg-[#27272A] text-[14px] font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#4F46E5] text-white hover:bg-[#4338CA] text-[14px] font-semibold cursor-pointer"
            >
              Simpan Mapel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
