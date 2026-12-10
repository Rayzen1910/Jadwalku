import { CheckCircle2, Circle, ClipboardList, Plus, RefreshCw, RotateCcw, Trash2, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { AvatarTone, DaySchedule } from '../types/schedule';
import { getBagProgress, getPiketProgress } from '../utils/scheduleLogic';

interface RightPanelProps {
  daySchedule: DaySchedule;
  isEditMode: boolean;
  onToggleBagItem: (itemId: string) => void;
  onAddBagItem: (label: string) => void;
  onRemoveBagItem: (itemId: string) => void;
  onSetAllBagItems: (checked: boolean) => void;
  onSyncDaySubjectsToBag: () => void;
  onTogglePiketTask: (taskId: string) => void;
  onAddPiketTask: (label: string) => void;
  onRemovePiketTask: (taskId: string) => void;
  onTogglePiketMember: (memberId: string) => void;
  onAddPiketMember: (name: string) => void;
  onRemovePiketMember: (memberId: string) => void;
}

const AVATAR_TONE_CLASSES: Record<AvatarTone, string> = {
  primary: 'bg-[#4F46E5] text-white',
  secondary: 'bg-[#10B981] text-[#002113]',
  warning: 'bg-[#F59E0B] text-[#2A1700]',
  neutral: 'bg-[#222226] text-[#FAFAFA]',
};

export function RightPanel({
  daySchedule,
  isEditMode,
  onToggleBagItem,
  onAddBagItem,
  onRemoveBagItem,
  onSetAllBagItems,
  onSyncDaySubjectsToBag,
  onTogglePiketTask,
  onAddPiketTask,
  onRemovePiketTask,
  onTogglePiketMember,
  onAddPiketMember,
  onRemovePiketMember,
}: RightPanelProps) {
  const [newItemLabel, setNewItemLabel] = useState('');
  const [bagFormError, setBagFormError] = useState<string | null>(null);
  const [newTaskLabel, setNewTaskLabel] = useState('');
  const [newMemberName, setNewMemberName] = useState('');

  const bagProgress = getBagProgress(daySchedule.bagItems);
  const piketProgress = getPiketProgress(daySchedule.piket.tasks);
  const allBagChecked = bagProgress.total > 0 && bagProgress.checked === bagProgress.total;

  const handleAddBagSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newItemLabel.trim();
    if (!trimmed) {
      setBagFormError('Masukkan nama perlengkapan terlebih dahulu.');
      return;
    }
    const exists = daySchedule.bagItems.some(
      (b) => b.label.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setBagFormError('Barang ini sudah ada di daftar.');
      return;
    }
    onAddBagItem(trimmed);
    setNewItemLabel('');
    setBagFormError(null);
  };

  const handleAddTaskSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskLabel.trim();
    if (!trimmed) return;
    onAddPiketTask(trimmed);
    setNewTaskLabel('');
  };

  const handleAddMemberSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newMemberName.trim();
    if (!trimmed) return;
    onAddPiketMember(trimmed);
    setNewMemberName('');
  };

  const piketSubtitle = piketProgress.allDone
    ? 'Semua Tugas Piket Selesai!'
    : daySchedule.piket.tasks.length === 0
      ? 'Belum ada tugas piket'
      : daySchedule.piket.subtitle;

  return (
    <aside className="p-4 sm:p-6 lg:pl-0 flex flex-col gap-6">
      <div className="lg:sticky lg:top-6 flex flex-col gap-6">
        {/* Top Card: Checklist Perlengkapan Tas */}
        <section className="bg-[#18181B]/90 backdrop-blur-md border border-[#27272A] rounded-xl p-5 sm:p-6 flex flex-col gap-4">
          <header className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-[16px] leading-[22px] font-semibold text-[#FAFAFA] text-balance">
                Checklist Perlengkapan Tas
              </h2>
              <span
                data-testid="bag-progress-badge"
                className="text-[11px] leading-[14px] font-semibold px-2.5 py-1 rounded-full bg-[#003824] text-[#6FFBBE] border border-[#10B981]/40 tabular-nums whitespace-nowrap shrink-0"
              >
                {bagProgress.checked}/{bagProgress.total} Barang Siap
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-[#222226] overflow-hidden border border-[#27272A]">
              <div
                data-testid="bag-progress-bar"
                className="h-full bg-[#10B981] rounded-full transition-all duration-200"
                style={{ width: `${bagProgress.percent}%` }}
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onSyncDaySubjectsToBag}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#A1A1AA] hover:text-[#E1E0FF] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] rounded px-1 py-0.5"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Sinkron Mapel</span>
              </button>

              {daySchedule.bagItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => onSetAllBagItems(!allBagChecked)}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] rounded px-1.5 py-0.5"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>{allBagChecked ? 'Kosongkan Semua' : 'Centang Semua'}</span>
                </button>
              )}
            </div>
          </header>

          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">Daftar perlengkapan tas</legend>
            {daySchedule.bagItems.length === 0 ? (
              <p className="text-[13px] text-[#A1A1AA] py-2">
                Belum ada daftar perlengkapan untuk hari {daySchedule.day}.
              </p>
            ) : (
              daySchedule.bagItems.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-2 min-h-[46px] px-3 py-2 rounded-lg border transition-colors duration-150 ${
                    item.checked
                      ? 'bg-[#003824]/25 border-[#10B981]/40'
                      : 'bg-[#222226]/60 border-[#27272A] hover:border-[#3F3F46]'
                  }`}
                >
                  <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={() => onToggleBagItem(item.id)}
                      className="w-4 h-4 rounded-sm accent-[#10B981] bg-[#09090B] border-[#3F3F46] cursor-pointer shrink-0"
                    />
                    <span
                      className={`text-[14px] leading-[20px] truncate ${
                        item.checked
                          ? 'text-[#FAFAFA] line-through opacity-75'
                          : 'text-[#FAFAFA]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </label>

                  <button
                    type="button"
                    onClick={() => onRemoveBagItem(item.id)}
                    aria-label={`Hapus barang ${item.label}`}
                    className={`p-1 rounded text-[#A1A1AA] hover:text-[#DE3730] hover:bg-[#DE3730]/10 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DE3730] ${
                      isEditMode ? 'opacity-100' : 'opacity-60 hover:opacity-100'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </fieldset>

          {/* Add Bag Item Inline Form */}
          <form onSubmit={handleAddBagSubmit} className="flex flex-col gap-1.5 pt-1">
            <div className="flex items-center gap-2">
              <label htmlFor="new-bag-item" className="sr-only">
                Tambah perlengkapan tas
              </label>
              <input
                id="new-bag-item"
                type="text"
                value={newItemLabel}
                onChange={(e) => {
                  setNewItemLabel(e.target.value);
                  if (bagFormError) setBagFormError(null);
                }}
                placeholder="Tambah barang..."
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[13px] text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#6366F1]"
              />
              <button
                type="submit"
                aria-label="Tambah perlengkapan"
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#222226] border border-[#27272A] text-[#FAFAFA] hover:bg-[#4F46E5] hover:border-[#6366F1] text-[13px] font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </div>
            {bagFormError && (
              <p role="alert" className="text-[12px] text-[#DE3730]">
                {bagFormError}
              </p>
            )}
          </form>
        </section>

        {/* Bottom Card: Status Piket Kelas */}
        <section
          className={`backdrop-blur-md border rounded-xl p-5 sm:p-6 flex flex-col gap-4 transition-colors ${
            piketProgress.allDone
              ? 'bg-[#003824]/25 border-[#10B981]/40'
              : 'bg-[#472A00]/35 border-[#F59E0B]/40'
          }`}
        >
          <header className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                  piketProgress.allDone
                    ? 'bg-[#003824] border-[#10B981]/40 text-[#10B981]'
                    : 'bg-[#472A00] border-[#F59E0B]/40 text-[#F59E0B]'
                }`}
              >
                <ClipboardList className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-title text-[16px] leading-[22px] font-semibold text-[#FAFAFA]">
                  Status Piket Kelas
                </h2>
                <p
                  className={`text-[12px] leading-[16px] font-medium ${
                    piketProgress.allDone ? 'text-[#6FFBBE]' : 'text-[#F59E0B]'
                  }`}
                >
                  {piketSubtitle}
                </p>
              </div>
            </div>
            <span className="text-[11px] leading-[14px] font-semibold tabular-nums text-[#A1A1AA] shrink-0">
              {piketProgress.done}/{piketProgress.total}
            </span>
          </header>

          {daySchedule.piket.tasks.length === 0 ? (
            <p className="text-[13px] text-[#A1A1AA]">
              Tambahkan tugas piket untuk hari {daySchedule.day}.
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {daySchedule.piket.tasks.map((task) => (
                <li key={task.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-pressed={task.done}
                    onClick={() => onTogglePiketTask(task.id)}
                    className="flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-black/20 transition-colors text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]"
                  >
                    {task.done ? (
                      <CheckCircle2
                        className="w-4 h-4 text-[#10B981] shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="w-4 h-4 text-[#F59E0B] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`text-[14px] leading-[20px] truncate ${
                        task.done ? 'text-[#FAFAFA] line-through opacity-75' : 'text-[#FAFAFA]'
                      }`}
                    >
                      {task.label}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemovePiketTask(task.id)}
                    aria-label={`Hapus tugas piket ${task.label}`}
                    className="p-1.5 rounded text-[#A1A1AA] hover:text-[#DE3730] opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* Add Piket Task Inline */}
          <form onSubmit={handleAddTaskSubmit} className="flex items-center gap-2">
            <label htmlFor="new-piket-task" className="sr-only">
              Tambah tugas piket
            </label>
            <input
              id="new-piket-task"
              type="text"
              value={newTaskLabel}
              onChange={(e) => setNewTaskLabel(e.target.value)}
              placeholder="Tambah tugas piket..."
              className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#09090B]/80 border border-[#27272A] text-[12px] text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#F59E0B]"
            />
            <button
              type="submit"
              aria-label="Tambah tugas piket"
              className="inline-flex items-center justify-center p-1.5 rounded-lg bg-[#222226] border border-[#27272A] text-[#FAFAFA] hover:border-[#F59E0B] cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          <div className="pt-3 border-t border-[#F59E0B]/20 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] leading-[14px] font-semibold tracking-[0.2px] text-[#FFDDB8]">
                Anggota Regu {daySchedule.day}
              </span>
              {daySchedule.piket.members.length > 0 && (
                <span className="text-[11px] text-[#A1A1AA]">Klik untuk absen hadir</span>
              )}
            </div>

            {daySchedule.piket.members.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {daySchedule.piket.members.map((member) => (
                  <div key={member.id} className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      aria-pressed={member.present}
                      onClick={() => onTogglePiketMember(member.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${
                        member.present
                          ? 'bg-[#003824]/60 border-[#10B981]/60 text-[#6FFBBE]'
                          : 'bg-[#18181B] border-[#27272A] text-[#FAFAFA] hover:border-[#3F3F46]'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full text-[11px] font-semibold flex items-center justify-center ${
                          AVATAR_TONE_CLASSES[member.tone]
                        }`}
                      >
                        {member.initial}
                      </span>
                      <span className="text-[12px] leading-[16px] font-medium">
                        {member.name}
                      </span>
                      {member.present && (
                        <span className="text-[11px] text-[#10B981]" aria-hidden="true">
                          ✓
                        </span>
                      )}
                    </button>
                    {isEditMode && (
                      <button
                        type="button"
                        onClick={() => onRemovePiketMember(member.id)}
                        aria-label={`Hapus anggota ${member.name}`}
                        className="p-1 rounded-full text-[#A1A1AA] hover:text-[#DE3730] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddMemberSubmit} className="flex items-center gap-2 pt-1">
              <label htmlFor="new-piket-member" className="sr-only">
                Tambah anggota regu piket
              </label>
              <input
                id="new-piket-member"
                type="text"
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                placeholder="Tambah nama anggota piket..."
                className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#09090B]/80 border border-[#27272A] text-[12px] text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#F59E0B]"
              />
              <button
                type="submit"
                aria-label="Tambah anggota regu"
                className="inline-flex items-center justify-center p-1.5 rounded-lg bg-[#222226] border border-[#27272A] text-[#FAFAFA] hover:border-[#F59E0B] cursor-pointer shrink-0"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </section>
      </div>
    </aside>
  );
}
