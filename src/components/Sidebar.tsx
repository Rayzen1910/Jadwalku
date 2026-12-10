import { Bell, Calendar, CalendarCog, CalendarDays, RefreshCw, Sparkles } from 'lucide-react';
import { DAY_ORDER } from '../data/defaultSchedule';
import type { DayName, ScheduleAppState, SmartMode } from '../types/schedule';
import { getDayBadgeText, getSmartModeForDay } from '../utils/scheduleLogic';

interface SidebarProps {
  state: ScheduleAppState;
  isEditMode: boolean;
  onSelectMode: (mode: SmartMode) => void;
  onSelectDay: (day: DayName) => void;
  onToggleEditMode: () => void;
  onOpenAiImportModal: () => void;
  onOpenSyncModal: () => void;
  onOpenCalendarModal: () => void;
  onOpenNightReminderModal: () => void;
}

export function Sidebar({
  state,
  isEditMode,
  onSelectMode,
  onSelectDay,
  onToggleEditMode,
  onOpenAiImportModal,
  onOpenSyncModal,
  onOpenCalendarModal,
  onOpenNightReminderModal,
}: SidebarProps) {
  const smartMode = getSmartModeForDay(state, state.selectedDay);

  const modeCaption =
    smartMode === 'today'
      ? 'Fokus jadwal hari ini'
      : smartMode === 'tomorrow'
        ? `Siapkan tas untuk ${state.tomorrowDay}`
        : `Melihat jadwal hari ${state.selectedDay}`;

  return (
    <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto bg-[#18181B]/60 backdrop-blur-md border-r border-[#27272A] p-4 flex-col justify-between gap-4">
      <div className="flex flex-col gap-5">
        {/* App Logo */}
        <div className="flex items-center gap-3 px-2 pt-1">
          <div className="w-9 h-9 rounded-lg bg-[#1E1B4B] border border-[#6366F1]/50 flex items-center justify-center text-[#6366F1] shrink-0">
            <Calendar className="w-[18px] h-[18px]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <span className="font-headline text-[18px] leading-[24px] font-semibold text-[#FAFAFA] block truncate">
              JadwalKu
            </span>
            <span className="text-[11px] leading-[14px] font-semibold tracking-[0.2px] text-[#A1A1AA] block truncate">
              {state.className}
            </span>
          </div>
        </div>

        {/* Smart Mode Toggle Switch */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] leading-[14px] font-semibold tracking-[0.2px] text-[#A1A1AA]">
              Mode Pintar
            </span>
            <button
              type="button"
              onClick={onOpenNightReminderModal}
              aria-label="Pengaturan pengingat malam dan mode otomatis"
              title="Pengingat Malam & Auto >15.00"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A1A1AA] hover:text-[#E1E0FF] cursor-pointer"
            >
              <Bell className="w-3 h-3 text-[#F59E0B]" aria-hidden="true" />
              <span>{state.settings.autoTomorrowAfter15 ? 'Auto 15:00' : 'Manual'}</span>
            </button>
          </div>
          <div
            role="tablist"
            aria-label="Mode Pintar"
            className="grid grid-cols-2 p-1 rounded-lg bg-[#09090B] border border-[#27272A] gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={smartMode === 'today'}
              onClick={() => onSelectMode('today')}
              className={`px-2 py-1.5 rounded-md text-[12px] leading-[16px] font-medium transition-colors duration-150 text-center whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${
                smartMode === 'today'
                  ? 'bg-[#4F46E5] text-white'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              Hari Ini
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={smartMode === 'tomorrow'}
              onClick={() => onSelectMode('tomorrow')}
              className={`px-2 py-1.5 rounded-md text-[12px] leading-[16px] font-medium transition-colors duration-150 text-center whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${
                smartMode === 'tomorrow'
                  ? 'bg-[#4F46E5] text-white'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              Besok
            </button>
          </div>
          <p className="text-[12px] leading-[16px] text-[#A1A1AA] px-1">{modeCaption}</p>
        </div>

        {/* Quick Day Navigation */}
        <nav aria-label="Navigasi Hari" className="flex flex-col gap-1">
          <span className="text-[11px] leading-[14px] font-semibold tracking-[0.2px] text-[#A1A1AA] px-1 mb-0.5">
            Pilih Hari
          </span>
          <div className="flex flex-col gap-1">
            {DAY_ORDER.map((day) => {
              const isSelected = state.selectedDay === day;
              const badgeText = getDayBadgeText(state.days[day]);
              return (
                <button
                  key={day}
                  type="button"
                  aria-current={isSelected ? 'page' : undefined}
                  onClick={() => onSelectDay(day)}
                  className={`flex items-center justify-between px-3 py-1.5 rounded-lg transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${
                    isSelected
                      ? 'bg-[#1E1B4B] border border-[#6366F1]/60 text-[#E1E0FF]'
                      : 'border border-transparent text-[#A1A1AA] hover:bg-[#222226] hover:text-[#FAFAFA]'
                  }`}
                >
                  <span className="text-[14px] leading-[20px] font-semibold">{day}</span>
                  <span className="text-[11px] leading-[14px] font-semibold tabular-nums text-[#A1A1AA]">
                    {badgeText}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Bottom Sidebar Actions */}
      <div className="flex flex-col gap-2 pt-3 border-t border-[#27272A]">
        <button
          type="button"
          onClick={onOpenAiImportModal}
          className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#4F46E5] border border-[#6366F1] text-white hover:bg-[#4338CA] transition-colors duration-150 w-full text-[13px] font-semibold whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
        >
          <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Import Jadwal AI</span>
        </button>

        <button
          type="button"
          onClick={onOpenCalendarModal}
          className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#18181B] border border-[#27272A] text-[#FAFAFA] hover:bg-[#222226] hover:border-[#3F3F46] transition-colors duration-150 w-full text-[13px] font-semibold whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
        >
          <CalendarDays className="w-4 h-4 text-[#A1A1AA] shrink-0" aria-hidden="true" />
          <span>Kalender Sekolah</span>
        </button>

        <button
          type="button"
          aria-pressed={isEditMode}
          onClick={onToggleEditMode}
          className={`inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-[13px] leading-[18px] font-semibold transition-colors duration-150 w-full whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${
            isEditMode
              ? 'bg-[#4F46E5] border-[#6366F1] text-white hover:bg-[#4338CA]'
              : 'bg-[#18181B] border-[#27272A] text-[#FAFAFA] hover:bg-[#222226] hover:border-[#3F3F46]'
          }`}
        >
          <CalendarCog className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{isEditMode ? 'Selesai Edit' : 'Edit Jadwal'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSyncModal}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E1B4B] border border-[#6366F1] text-[#E1E0FF] hover:bg-[#4F46E5] hover:text-white transition-colors duration-150 w-full text-[12px] leading-[16px] font-semibold whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
        >
          <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Sync / Export JSON</span>
        </button>
      </div>
    </aside>
  );
}
