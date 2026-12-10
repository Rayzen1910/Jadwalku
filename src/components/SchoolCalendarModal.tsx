import { CalendarDays, Plus, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { SchoolEvent, SchoolEventCategory } from '../types/schedule';
import { getUpcomingSchoolEvents } from '../utils/scheduleLogic';

interface SchoolCalendarModalProps {
  isOpen: boolean;
  events: SchoolEvent[];
  onClose: () => void;
  onAddEvent: (input: {
    title: string;
    date: string;
    category: SchoolEventCategory;
    note?: string;
  }) => void;
  onDeleteEvent: (eventId: string) => void;
}

const CATEGORY_BADGE_CLASSES: Record<SchoolEventCategory, string> = {
  Ujian: 'bg-[#472A00] text-[#FFDDB8] border-[#F59E0B]/40',
  Libur: 'bg-[#003824] text-[#6FFBBE] border-[#10B981]/40',
  Agenda: 'bg-[#1E1B4B] text-[#E1E0FF] border-[#6366F1]/40',
};

export function SchoolCalendarModal({
  isOpen,
  events,
  onClose,
  onAddEvent,
  onDeleteEvent,
}: SchoolCalendarModalProps) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('2026-12-18');
  const [category, setCategory] = useState<SchoolEventCategory>('Agenda');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const upcoming = getUpcomingSchoolEvents(events);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Nama agenda atau hari libur wajib diisi.');
      return;
    }
    if (!date) {
      setError('Tanggal wajib diisi.');
      return;
    }
    onAddEvent({
      title: title.trim(),
      date,
      category,
      note: note.trim() || undefined,
    });
    setTitle('');
    setNote('');
    setError(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="calendar-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg bg-[#18181B] border border-[#27272A] rounded-xl p-6 flex flex-col gap-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        <header className="flex items-center justify-between gap-3 border-b border-[#27272A] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#1E1B4B] border border-[#6366F1]/50 flex items-center justify-center text-[#6366F1]">
              <CalendarDays className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="calendar-modal-title" className="font-title text-[18px] font-semibold text-[#FAFAFA]">
                Kalender Sekolah &amp; Hitung Mundur
              </h2>
              <p className="text-[12px] text-[#A1A1AA]">
                Pantau jadwal ujian, agenda sekolah, dan hitung mundur hari libur.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kalender sekolah"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#222226] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <div className="flex flex-col gap-2.5">
          {upcoming.length === 0 ? (
            <p className="text-[13px] text-[#A1A1AA] py-4 text-center border border-dashed border-[#27272A] rounded-lg">
              Belum ada agenda sekolah mendatang.
            </p>
          ) : (
            upcoming.map((evt) => (
              <div
                key={evt.id}
                className="flex items-start justify-between gap-3 p-3.5 rounded-lg bg-[#09090B] border border-[#27272A]"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${CATEGORY_BADGE_CLASSES[evt.category]}`}
                    >
                      {evt.category}
                    </span>
                    <span className="text-[12px] font-mono tabular-nums text-[#A1A1AA]">
                      {evt.date}
                    </span>
                  </div>
                  <p className="text-[14px] font-semibold text-[#FAFAFA]">{evt.title}</p>
                  {evt.note && <p className="text-[12px] text-[#A1A1AA]">{evt.note}</p>}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[12px] font-semibold tabular-nums px-2.5 py-1 rounded-md bg-[#222226] border border-[#27272A] text-[#FAFAFA]">
                    {evt.daysRemaining === 0 ? 'Hari Ini' : `H-${evt.daysRemaining}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteEvent(evt.id)}
                    aria-label={`Hapus agenda ${evt.title}`}
                    className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#DE3730] hover:bg-[#DE3730]/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Add New School Event */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 pt-3 border-t border-[#27272A]">
          <span className="text-[13px] font-semibold text-[#FAFAFA]">Tambah Agenda / Libur Baru</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              aria-label="Judul agenda sekolah"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Contoh: Ujian Praktik Fisika"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[13px] text-[#FAFAFA] focus:outline-none focus:border-[#6366F1]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                aria-label="Tanggal agenda"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[12px] text-[#FAFAFA] tabular-nums focus:outline-none focus:border-[#6366F1]"
              />
              <select
                aria-label="Kategori agenda"
                value={category}
                onChange={(e) => setCategory(e.target.value as SchoolEventCategory)}
                className="px-2.5 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[12px] text-[#FAFAFA] focus:outline-none focus:border-[#6366F1]"
              >
                <option value="Agenda">Agenda</option>
                <option value="Ujian">Ujian</option>
                <option value="Libur">Libur</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              aria-label="Catatan agenda"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan singkat (opsional)"
              className="flex-1 px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[13px] text-[#FAFAFA] focus:outline-none focus:border-[#6366F1]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4F46E5] text-white hover:bg-[#4338CA] text-[13px] font-semibold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah</span>
            </button>
          </div>
          {error && (
            <p role="alert" className="text-[12px] text-[#DE3730]">
              {error}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
