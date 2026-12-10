import type { DayName, DaySchedule, ScheduleAppState } from '../types/schedule';

export const DAY_ORDER: DayName[] = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const DAY_DATE_LABELS: Record<DayName, string> = {
  Senin: 'Senin, 14 Desember 2026',
  Selasa: 'Selasa, 15 Desember 2026',
  Rabu: 'Rabu, 10 Desember 2026',
  Kamis: 'Kamis, 11 Desember 2026',
  Jumat: 'Jumat, 12 Desember 2026',
  Sabtu: 'Sabtu, 13 Desember 2026',
};

function createEmptyDay(day: DayName): DaySchedule {
  return {
    day,
    dateLabel: DAY_DATE_LABELS[day],
    summaryLabel: 'Kosong',
    attributes: {
      uniform: 'Belum diatur',
      kasAmount: 0,
      kasPaid: false,
    },
    subjects: [],
    bagItems: [],
    piket: {
      subtitle: `Regu Piket ${day}`,
      isDutyDay: false,
      tasks: [],
      members: [],
    },
  };
}

export function createDefaultScheduleState(): ScheduleAppState {
  return {
    version: 3,
    className: 'Kelas Saya',
    todayDay: 'Rabu',
    tomorrowDay: 'Kamis',
    selectedDay: 'Rabu',
    settings: {
      autoTomorrowAfter15: true,
      nightReminderEnabled: true,
    },
    schoolEvents: [],
    days: {
      Senin: createEmptyDay('Senin'),
      Selasa: createEmptyDay('Selasa'),
      Rabu: createEmptyDay('Rabu'),
      Kamis: createEmptyDay('Kamis'),
      Jumat: createEmptyDay('Jumat'),
      Sabtu: createEmptyDay('Sabtu'),
    },
  };
}
