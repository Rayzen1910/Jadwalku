import { Bell, CheckCircle2, Moon, X } from 'lucide-react';
import { useState } from 'react';
import type { ScheduleAppState } from '../types/schedule';
import { getNighttimeReminderSummary } from '../utils/scheduleLogic';

interface NightReminderModalProps {
  isOpen: boolean;
  state: ScheduleAppState;
  onClose: () => void;
  onToggleNightReminder: () => void;
  onToggleAutoTomorrow: () => void;
  onSwitchToTomorrow: () => void;
}

export function NightReminderModal({
  isOpen,
  state,
  onClose,
  onToggleNightReminder,
  onToggleAutoTomorrow,
  onSwitchToTomorrow,
}: NightReminderModalProps) {
  const [notifStatus, setNotifStatus] = useState<string | null>(null);

  if (!isOpen) return null;

  const summary = getNighttimeReminderSummary(state);

  const handleTestBrowserReminder = async () => {
    const bodyText = `Besok ${summary.tomorrowDay}: Seragam ${summary.uniform}. ${summary.unpackedCount} dari ${summary.totalBagCount} perlengkapan belum diceklis. ${summary.piketSubtitle}.`;
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm =
          Notification.permission === 'granted'
            ? 'granted'
            : await Notification.requestPermission();
        if (perm === 'granted') {
          new Notification(`Pengingat Malam JadwalKu (${summary.tomorrowDay})`, {
            body: bodyText,
          });
          setNotifStatus('Notifikasi pengingat malam dikirim ke perangkat.');
          return;
        }
      } catch {
        // Fallback inside iframe/headless
      }
    }
    setNotifStatus(`Pratinjau Pengingat: ${bodyText}`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="night-reminder-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-md bg-[#18181B] border border-[#27272A] rounded-xl p-6 flex flex-col gap-5 shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-[#27272A] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#1E1B4B] border border-[#6366F1]/50 flex items-center justify-center text-[#6366F1]">
              <Moon className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="night-reminder-title" className="font-title text-[18px] font-semibold text-[#FAFAFA]">
                Pengingat Malam &amp; Mode Pintar
              </h2>
              <p className="text-[12px] text-[#A1A1AA]">
                Ringkasan persiapan otomatis untuk besok ({summary.tomorrowDay}).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengingat malam"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#222226] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Tomorrow Prep Summary */}
        <div className="rounded-lg bg-[#09090B] border border-[#27272A] p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-[#A1A1AA]">Seragam Besok</span>
            <span className="font-semibold text-[#FAFAFA]">{summary.uniform}</span>
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-[#A1A1AA]">Jumlah Mapel</span>
            <span className="font-semibold tabular-nums text-[#FAFAFA]">{summary.subjectCount} Mapel</span>
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-[#A1A1AA]">Perlengkapan Belum Siap</span>
            <span className="font-semibold tabular-nums text-[#F59E0B]">
              {summary.unpackedCount}/{summary.totalBagCount} Barang
            </span>
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-[#A1A1AA]">Uang Kas</span>
            <span className="font-semibold tabular-nums text-[#FAFAFA]">{summary.kasLabel}</span>
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-[#A1A1AA]">Status Piket</span>
            <span className="font-semibold text-[#E1E0FF]">{summary.piketSubtitle}</span>
          </div>
        </div>

        {/* Settings Toggles */}
        <div className="flex flex-col gap-2.5">
          <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#222226]/60 border border-[#27272A] cursor-pointer">
            <div className="min-w-0">
              <span className="text-[13px] font-semibold text-[#FAFAFA] block">
                Otomatis Mode Besok setelah 15.00
              </span>
              <span className="text-[12px] text-[#A1A1AA]">
                Checklist tas otomatis menampilkan mapel besok saat sore/malam.
              </span>
            </div>
            <input
              type="checkbox"
              checked={state.settings.autoTomorrowAfter15}
              onChange={onToggleAutoTomorrow}
              className="w-4 h-4 accent-[#4F46E5] cursor-pointer shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#222226]/60 border border-[#27272A] cursor-pointer">
            <div className="min-w-0">
              <span className="text-[13px] font-semibold text-[#FAFAFA] block">
                Pengingat Malam Hari (19.00)
              </span>
              <span className="text-[12px] text-[#A1A1AA]">
                Tampilkan ringkasan buku, seragam, dan piket besok di dasbor.
              </span>
            </div>
            <input
              type="checkbox"
              checked={state.settings.nightReminderEnabled}
              onChange={onToggleNightReminder}
              className="w-4 h-4 accent-[#4F46E5] cursor-pointer shrink-0"
            />
          </label>
        </div>

        {notifStatus && (
          <div className="px-3 py-2.5 rounded-lg bg-[#003824]/60 border border-[#10B981]/40 text-[#6FFBBE] text-[12px] flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{notifStatus}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={handleTestBrowserReminder}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#222226] border border-[#27272A] text-[#FAFAFA] hover:border-[#3F3F46] text-[13px] font-semibold cursor-pointer"
          >
            <Bell className="w-4 h-4 text-[#F59E0B]" aria-hidden="true" />
            <span>Uji Pengingat Malam</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSwitchToTomorrow();
              onClose();
            }}
            className="px-4 py-2 rounded-lg bg-[#4F46E5] text-white hover:bg-[#4338CA] text-[13px] font-semibold cursor-pointer"
          >
            Siapkan Tas {summary.tomorrowDay}
          </button>
        </div>
      </div>
    </div>
  );
}
