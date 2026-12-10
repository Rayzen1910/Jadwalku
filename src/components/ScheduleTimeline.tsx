import { CalendarDays, CheckCircle2, Coins, Pencil, Plus, Shirt, Sparkles, Trash2, X } from 'lucide-react';
import type { BagItem, DaySchedule, SchoolEvent, SmartMode, SubjectSlot } from '../types/schedule';
import { formatRupiah, getHeaderStatusBadge, getUpcomingSchoolEvents } from '../utils/scheduleLogic';

interface ScheduleTimelineProps {
  daySchedule: DaySchedule;
  schoolEvents: SchoolEvent[];
  smartMode: SmartMode | null;
  isEditMode: boolean;
  bagItems: BagItem[];
  toastMessage: string | null;
  onDismissToast: () => void;
  onCycleSubjectStatus: (subjectId: string) => void;
  onSyncEquipmentToBag: (equipmentName: string) => void;
  onToggleKasPaid: () => void;
  onOpenEditAttributes: () => void;
  onOpenCalendarModal: () => void;
  onOpenAiImportModal: () => void;
  onOpenAddSubject: () => void;
  onOpenEditSubject: (slot: SubjectSlot) => void;
  onDeleteSubject: (slot: SubjectSlot) => void;
  onOpenClassEdit: () => void;
}

export function ScheduleTimeline({
  daySchedule,
  schoolEvents,
  smartMode,
  isEditMode,
  bagItems,
  toastMessage,
  onDismissToast,
  onCycleSubjectStatus,
  onSyncEquipmentToBag,
  onToggleKasPaid,
  onOpenEditAttributes,
  onOpenCalendarModal,
  onOpenAiImportModal,
  onOpenAddSubject,
  onOpenEditSubject,
  onDeleteSubject,
  onOpenClassEdit,
}: ScheduleTimelineProps) {
  const headerStatus = getHeaderStatusBadge(daySchedule, smartMode);
  const nextEvent = getUpcomingSchoolEvents(schoolEvents)[0];

  const headerBadgeClasses =
    headerStatus.tone === 'success'
      ? 'bg-[#003824] text-[#6FFBBE] border-[#10B981]/40'
      : headerStatus.tone === 'indigo'
        ? 'bg-[#1E1B4B] text-[#E1E0FF] border-[#6366F1]/50'
        : headerStatus.tone === 'warning'
          ? 'bg-[#472A00] text-[#FFDDB8] border-[#F59E0B]/40'
          : 'bg-[#222226] text-[#A1A1AA] border-[#27272A]';

  const isEquipmentPacked = (equip: string): boolean => {
    const normalized = equip.trim().toLowerCase();
    return bagItems.some(
      (b) =>
        b.checked &&
        (b.label.toLowerCase() === normalized ||
          b.label.toLowerCase().includes(normalized) ||
          normalized.includes(b.label.toLowerCase()))
    );
  };

  return (
    <main className="p-4 sm:p-6 flex flex-col gap-6 min-w-0">
      <header className="flex flex-col gap-3 border-b border-[#27272A] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[12px] leading-[16px] font-medium text-[#A1A1AA] mb-1">
              {isEditMode ? 'Mode Edit Jadwal Aktif' : 'Jadwal Pelajaran Harian'}
            </p>
            <h1 className="font-headline text-[22px] sm:text-[24px] leading-[30px] font-bold tracking-[-0.25px] text-[#FAFAFA] text-balance">
              {daySchedule.dateLabel}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isEditMode ? (
              <>
                <button
                  type="button"
                  onClick={onOpenClassEdit}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#18181B] border border-[#27272A] text-[#FAFAFA] hover:bg-[#222226] text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#A1A1AA]" aria-hidden="true" />
                  <span>Ubah Kelas</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAddSubject}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4F46E5] text-white hover:bg-[#4338CA] text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah Mapel</span>
                </button>
              </>
            ) : (
              <span
                role="status"
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] leading-[14px] font-semibold whitespace-nowrap ${headerBadgeClasses}`}
              >
                {headerStatus.label}
              </span>
            )}
          </div>
        </div>

        {/* Daily Attributes Bar: Seragam, Uang Kas, & Countdown Agenda */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenEditAttributes}
            aria-label={`Ubah seragam dan uang kas hari ${daySchedule.day}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#18181B] border border-[#27272A] hover:border-[#3F3F46] text-[12px] font-medium text-[#FAFAFA] transition-colors cursor-pointer"
          >
            <Shirt className="w-3.5 h-3.5 text-[#6366F1]" aria-hidden="true" />
            <span>Seragam: {daySchedule.attributes.uniform}</span>
          </button>

          {daySchedule.attributes.kasAmount > 0 ? (
            <button
              type="button"
              aria-pressed={daySchedule.attributes.kasPaid}
              onClick={onToggleKasPaid}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[12px] font-medium tabular-nums transition-colors cursor-pointer ${
                daySchedule.attributes.kasPaid
                  ? 'bg-[#003824]/60 border-[#10B981]/50 text-[#6FFBBE]'
                  : 'bg-[#18181B] border-[#27272A] hover:border-[#F59E0B]/50 text-[#FAFAFA]'
              }`}
            >
              <Coins className="w-3.5 h-3.5 text-[#F59E0B]" aria-hidden="true" />
              <span>
                Kas: {formatRupiah(daySchedule.attributes.kasAmount)}
                {daySchedule.attributes.kasPaid ? ' · Lunas' : ''}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenEditAttributes}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#18181B] border border-[#27272A] hover:border-[#3F3F46] text-[12px] font-medium text-[#A1A1AA] cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kas: Tidak Ada</span>
            </button>
          )}

          {nextEvent && (
            <button
              type="button"
              onClick={onOpenCalendarModal}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#18181B] border border-[#27272A] hover:border-[#6366F1]/50 text-[12px] font-medium text-[#E1E0FF] tabular-nums transition-colors cursor-pointer"
            >
              <CalendarDays className="w-3.5 h-3.5 text-[#6366F1]" aria-hidden="true" />
              <span>
                {nextEvent.title} · {nextEvent.daysRemaining === 0 ? 'Hari Ini' : `H-${nextEvent.daysRemaining}`}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="px-4 py-3 rounded-lg bg-[#003824]/80 border border-[#10B981]/40 text-[#6FFBBE] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" aria-hidden="true" />
            <span className="text-[14px] leading-[20px] truncate">{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={onDismissToast}
            className="p-1 rounded text-[#6FFBBE] hover:text-white hover:bg-[#10B981]/20 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]"
            aria-label="Tutup notifikasi"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Vertical Schedule Timeline Cards */}
      <section aria-label="Linimasa Pelajaran" className="flex flex-col gap-4">
        {daySchedule.subjects.length === 0 ? (
          <div className="bg-[#18181B]/85 border border-dashed border-[#3F3F46] rounded-xl p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-3">
            <p className="font-title text-[16px] font-semibold text-[#FAFAFA]">
              Belum ada mata pelajaran untuk hari {daySchedule.day}
            </p>
            <p className="text-[14px] text-[#A1A1AA] max-w-md">
              Tambahkan jadwal secara manual atau gunakan AI untuk membaca foto maupun PDF jadwal sekolahmu otomatis.
            </p>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onOpenAiImportModal}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-[#4F46E5] text-white hover:bg-[#4338CA] text-[13px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Import Jadwal AI</span>
              </button>
              <button
                type="button"
                onClick={onOpenAddSubject}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-[#222226] border border-[#27272A] text-[#FAFAFA] hover:border-[#3F3F46] text-[13px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Mapel Pertama</span>
              </button>
            </div>
          </div>
        ) : (
          daySchedule.subjects.map((slot) => {
            const isActive = slot.status === 'Berlangsung';
            return (
              <article
                key={slot.id}
                data-testid={`subject-card-${slot.id}`}
                className={`backdrop-blur-md rounded-xl p-4 sm:p-6 flex flex-col gap-3 transition-colors duration-150 ${
                  isActive
                    ? 'bg-[#18181B]/95 border border-[#6366F1] ring-2 ring-[#6366F1]/30'
                    : 'bg-[#18181B]/85 border border-[#27272A]'
                }`}
              >
                <header className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1 min-w-0">
                    <span
                      className={`text-[12px] leading-[16px] font-medium tabular-nums break-words ${
                        isActive ? 'text-[#E1E0FF]' : 'text-[#A1A1AA]'
                      }`}
                    >
                      {slot.startTime} - {slot.endTime} · {slot.room}
                    </span>
                    <h2 className="font-title text-[17px] sm:text-[18px] leading-[24px] font-semibold text-[#FAFAFA] line-clamp-2 sm:truncate">
                      {slot.subject}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onCycleSubjectStatus(slot.id)}
                      aria-label={`Ubah status ${slot.subject} (saat ini ${slot.status})`}
                      title="Klik untuk mengubah status pelajaran"
                      className={`text-[11px] leading-[14px] font-semibold px-2.5 py-1 rounded-full transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${
                        isActive
                          ? 'bg-[#4F46E5] text-white hover:bg-[#4338CA]'
                          : 'bg-[#222226] border border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46]'
                      }`}
                    >
                      {slot.status}
                    </button>

                    {isEditMode && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenEditSubject(slot)}
                          aria-label={`Edit ${slot.subject}`}
                          className="p-1.5 rounded-lg bg-[#222226] border border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSubject(slot)}
                          aria-label={`Hapus ${slot.subject}`}
                          className="p-1.5 rounded-lg bg-[#222226] border border-[#27272A] text-[#DE3730] hover:bg-[#DE3730]/15 hover:border-[#DE3730]/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DE3730]"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </header>

                {slot.equipment.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {slot.equipment.map((item) => {
                      const packed = isEquipmentPacked(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => onSyncEquipmentToBag(item)}
                          aria-label={`Tandai perlengkapan ${item} di checklist tas`}
                          className={`text-[12px] leading-[16px] font-medium px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${
                            packed
                              ? 'bg-[#003824]/60 border-[#10B981]/50 text-[#6FFBBE]'
                              : isActive
                                ? 'bg-[#1E1B4B] border-[#6366F1]/40 text-[#E1E0FF] hover:border-[#6366F1]'
                                : 'bg-[#222226] border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46]'
                          }`}
                        >
                          {packed ? `✓ ${item}` : item}
                        </button>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>
    </main>
  );
}
