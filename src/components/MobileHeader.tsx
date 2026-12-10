import { Bell, Calendar, CalendarCog, CalendarDays, RefreshCw, Sparkles } from 'lucide-react';
import { DAY_ORDER } from '../data/defaultSchedule';
import type { DayName, ScheduleAppState, SmartMode } from '../types/schedule';
import { getDayBadgeText, getSmartModeForDay } from '../utils/scheduleLogic';

interface MobileHeaderProps {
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

export function MobileHeader({
  state,
  isEditMode,
  onSelectMode,
  onSelectDay,
  onToggleEditMode,
  onOpenAiImportModal,
  onOpenSyncModal,
  onOpenCalendarModal,
  onOpenNightReminderModal,
}: MobileHeaderProps) {
  const smartMode = getSmartModeForDay(state, state.selectedDay);

  return (
    <header className="lg:hidden bg-[#18181B]/95 border-b border-[#27272A] px-3.5 py-3 flex flex-col gap-3">
      {/* Row 1: Brand + Primary Quick Actions (360px friendly) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#1E1B4B] border border-[#6366F1]/50 flex items-center justify-center text-[#6366F1] shrink-0">
            <Calendar className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <span className="font-headline text-[16px] leading-[20px] font-semibold text-[#FAFAFA] block truncate">
              JadwalKu
            </span>
            <span className="text-[11px] leading-[14px] font-medium text-[#A1A1AA] block truncate">
              {state.className}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAiImportModal}
            aria-label="Import Jadwal AI"
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg bg-[#4F46E5] border border-[#6366F1] text-white hover:bg-[#4338CA] text-[12px] font-semibold cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Import AI</span>
          </button>

          <button
            type="button"
            aria-pressed={isEditMode}
            onClick={onToggleEditMode}
            aria-label={isEditMode ? 'Selesai Edit Jadwal' : 'Edit Jadwal'}
            className={`inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1.5 rounded-lg border text-[12px] font-semibold cursor-pointer whitespace-nowrap ${
              isEditMode
                ? 'bg-[#1E1B4B] border-[#6366F1] text-[#E1E0FF]'
                : 'bg-[#222226] border-[#27272A] text-[#FAFAFA]'
            }`}
          >
            <CalendarCog className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{isEditMode ? 'Selesai' : 'Edit'}</span>
          </button>
        </div>
      </div>

      {/* Row 2: Smart Mode Toggle + Secondary Quick Actions */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
        <div
          role="tablist"
          aria-label="Mode Pintar"
          className="inline-flex p-0.5 rounded-lg bg-[#09090B] border border-[#27272A] shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={smartMode === 'today'}
            onClick={() => onSelectMode('today')}
            className={`min-h-[36px] px-3 py-1 rounded-md text-[12px] font-semibold whitespace-nowrap cursor-pointer ${
              smartMode === 'today' ? 'bg-[#4F46E5] text-white' : 'text-[#A1A1AA]'
            }`}
          >
            Hari Ini
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={smartMode === 'tomorrow'}
            onClick={() => onSelectMode('tomorrow')}
            className={`min-h-[36px] px-3 py-1 rounded-md text-[12px] font-semibold whitespace-nowrap cursor-pointer ${
              smartMode === 'tomorrow' ? 'bg-[#4F46E5] text-white' : 'text-[#A1A1AA]'
            }`}
          >
            Besok
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenNightReminderModal}
          aria-label="Pengingat Malam"
          className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#F59E0B] text-[12px] font-semibold whitespace-nowrap cursor-pointer shrink-0"
        >
          <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Pengingat</span>
        </button>

        <button
          type="button"
          onClick={onOpenCalendarModal}
          aria-label="Kalender Sekolah"
          className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#FAFAFA] text-[12px] font-semibold whitespace-nowrap cursor-pointer shrink-0"
        >
          <CalendarDays className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" aria-hidden="true" />
          <span>Kalender</span>
        </button>

        <button
          type="button"
          onClick={onOpenSyncModal}
          aria-label="Sync atau Export JSON"
          className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#1E1B4B] border border-[#6366F1]/70 text-[#E1E0FF] text-[12px] font-semibold whitespace-nowrap cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>JSON</span>
        </button>
      </div>

      {/* Row 3: Horizontal Scrollable Day Pills */}
      <nav aria-label="Navigasi Hari Mobile" className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
        {DAY_ORDER.map((day) => {
          const isSelected = state.selectedDay === day;
          const badge = getDayBadgeText(state.days[day]);
          const countNum = state.days[day].subjects.length;
          return (
            <button
              key={day}
              type="button"
              aria-current={isSelected ? 'page' : undefined}
              onClick={() => onSelectDay(day)}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap cursor-pointer border transition-colors shrink-0 ${
                isSelected
                  ? 'bg-[#4F46E5] border-[#6366F1] text-white'
                  : 'bg-[#09090B] border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              <span>{day}</span>
              {countNum > 0 && (
                <span
                  className={`text-[11px] tabular-nums ${
                    isSelected ? 'text-[#E1E0FF]' : 'text-[#71717A]'
                  }`}
                >
                  · {badge === 'Ekskul' ? 'Ekskul' : countNum}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
