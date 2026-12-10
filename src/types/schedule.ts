export type DayName = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';

export type SmartMode = 'today' | 'tomorrow';

export type SubjectStatus = 'Selesai' | 'Berlangsung' | 'Berikutnya' | 'Siang' | 'Terjadwal' | 'Ekskul';

export interface SubjectSlot {
  id: string;
  startTime: string;
  endTime: string;
  room: string;
  subject: string;
  status: SubjectStatus;
  equipment: string[];
}

export interface BagItem {
  id: string;
  label: string;
  checked: boolean;
}

export interface PiketTask {
  id: string;
  label: string;
  done: boolean;
}

export type AvatarTone = 'primary' | 'secondary' | 'warning' | 'neutral';

export interface PiketMember {
  id: string;
  name: string;
  initial: string;
  tone: AvatarTone;
  present: boolean;
}

export interface DailyAttributes {
  uniform: string;
  kasAmount: number;
  kasPaid: boolean;
}

export type SchoolEventCategory = 'Ujian' | 'Libur' | 'Agenda';

export interface SchoolEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  category: SchoolEventCategory;
  note?: string;
}

export interface DaySchedule {
  day: DayName;
  dateLabel: string;
  summaryLabel: string;
  attributes: DailyAttributes;
  subjects: SubjectSlot[];
  bagItems: BagItem[];
  piket: {
    subtitle: string;
    isDutyDay: boolean;
    tasks: PiketTask[];
    members: PiketMember[];
  };
}

export interface ScheduleSettings {
  autoTomorrowAfter15: boolean;
  nightReminderEnabled: boolean;
}

export interface ScheduleAppState {
  version: number;
  className: string;
  todayDay: DayName;
  tomorrowDay: DayName;
  selectedDay: DayName;
  settings: ScheduleSettings;
  schoolEvents: SchoolEvent[];
  days: Record<DayName, DaySchedule>;
}
