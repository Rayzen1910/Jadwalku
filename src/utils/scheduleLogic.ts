import { createDefaultScheduleState, DAY_ORDER } from '../data/defaultSchedule';
import type {
  BagItem,
  DailyAttributes,
  DayName,
  DaySchedule,
  PiketTask,
  ScheduleAppState,
  SchoolEvent,
  SchoolEventCategory,
  SmartMode,
  SubjectSlot,
  SubjectStatus,
} from '../types/schedule';

export const STORAGE_KEY = 'jadwalku_state_v2';
export const LEGACY_STORAGE_KEY = 'jadwalku_state_v1';
export const REFERENCE_TODAY_DATE = '2026-12-10';

const STATUS_CYCLE: SubjectStatus[] = ['Terjadwal', 'Berlangsung', 'Selesai', 'Berikutnya', 'Siang', 'Ekskul'];

export function isAfterThreePm(hour: number): boolean {
  return hour >= 15;
}

export function isNighttimeHour(hour: number): boolean {
  return hour >= 18 || hour < 5;
}

export function resolveEffectiveSelectedDay(state: ScheduleAppState, hour: number): DayName {
  if (state.settings.autoTomorrowAfter15 && isAfterThreePm(hour)) {
    return state.tomorrowDay;
  }
  return state.selectedDay;
}

export function getSmartModeForDay(state: ScheduleAppState, day: DayName): SmartMode | null {
  if (day === state.todayDay) return 'today';
  if (day === state.tomorrowDay) return 'tomorrow';
  return null;
}

export function getDayBadgeText(daySchedule: DaySchedule): string {
  const count = daySchedule.subjects.length;
  if (count === 0) return 'Kosong';
  if (daySchedule.day === 'Sabtu' && daySchedule.subjects.every((s) => s.status === 'Ekskul')) {
    return 'Ekskul';
  }
  return `${count} Mapel`;
}

export function getBagProgress(items: BagItem[]): { checked: number; total: number; percent: number } {
  const total = items.length;
  if (total === 0) {
    return { checked: 0, total: 0, percent: 0 };
  }
  const checked = items.filter((item) => item.checked).length;
  return {
    checked,
    total,
    percent: Math.round((checked / total) * 100),
  };
}

export function getPiketProgress(tasks: PiketTask[]): { done: number; total: number; allDone: boolean } {
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  return {
    done,
    total,
    allDone: total > 0 && done === total,
  };
}

export function getHeaderStatusBadge(daySchedule: DaySchedule, mode: SmartMode | null): {
  label: string;
  tone: 'success' | 'indigo' | 'warning' | 'neutral';
} {
  const hasLive = daySchedule.subjects.some((s) => s.status === 'Berlangsung');
  if (hasLive && mode === 'today') {
    return { label: 'Sedang Berlangsung', tone: 'success' };
  }
  if (mode === 'tomorrow') {
    return { label: 'Persiapan Besok', tone: 'indigo' };
  }
  if (daySchedule.subjects.length === 0) {
    return { label: 'Belum Ada Jadwal', tone: 'neutral' };
  }
  if (daySchedule.day === 'Sabtu') {
    return { label: 'Kegiatan Ekskul', tone: 'warning' };
  }
  return { label: `${daySchedule.subjects.length} Mapel Terjadwal`, tone: 'neutral' };
}

export function formatRupiah(amount: number): string {
  if (amount <= 0) return 'Tidak Ada';
  return `Rp${amount.toLocaleString('id-ID')}`;
}

export function getNighttimeReminderSummary(state: ScheduleAppState): {
  tomorrowDay: DayName;
  uniform: string;
  kasLabel: string;
  subjectCount: number;
  unpackedCount: number;
  totalBagCount: number;
  piketSubtitle: string;
} {
  const tomorrow = state.days[state.tomorrowDay];
  const bagProgress = getBagProgress(tomorrow.bagItems);
  return {
    tomorrowDay: state.tomorrowDay,
    uniform: tomorrow.attributes.uniform,
    kasLabel: tomorrow.attributes.kasAmount > 0 ? formatRupiah(tomorrow.attributes.kasAmount) : 'Tidak ada kas',
    subjectCount: tomorrow.subjects.length,
    unpackedCount: bagProgress.total - bagProgress.checked,
    totalBagCount: bagProgress.total,
    piketSubtitle: tomorrow.piket.subtitle,
  };
}

export function getDaysUntilDate(targetDateStr: string, referenceDateStr = REFERENCE_TODAY_DATE): number {
  const [ty, tm, td] = targetDateStr.split('-').map(Number);
  const [ry, rm, rd] = referenceDateStr.split('-').map(Number);
  const targetUtc = Date.UTC(ty, (tm || 1) - 1, td || 1);
  const refUtc = Date.UTC(ry, (rm || 1) - 1, rd || 1);
  return Math.round((targetUtc - refUtc) / (1000 * 60 * 60 * 24));
}

export function getUpcomingSchoolEvents(
  events: SchoolEvent[],
  referenceDateStr = REFERENCE_TODAY_DATE
): Array<SchoolEvent & { daysRemaining: number }> {
  return events
    .map((evt) => ({
      ...evt,
      daysRemaining: getDaysUntilDate(evt.date, referenceDateStr),
    }))
    .filter((evt) => evt.daysRemaining >= 0)
    .sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export function selectDayInState(state: ScheduleAppState, day: DayName): ScheduleAppState {
  return {
    ...state,
    selectedDay: day,
  };
}

export function setSmartModeInState(state: ScheduleAppState, mode: SmartMode): ScheduleAppState {
  const targetDay = mode === 'today' ? state.todayDay : state.tomorrowDay;
  return {
    ...state,
    selectedDay: targetDay,
  };
}

export function toggleAutoTomorrowSetting(state: ScheduleAppState): ScheduleAppState {
  return {
    ...state,
    settings: {
      ...state.settings,
      autoTomorrowAfter15: !state.settings.autoTomorrowAfter15,
    },
  };
}

export function toggleNightReminderSetting(state: ScheduleAppState): ScheduleAppState {
  return {
    ...state,
    settings: {
      ...state.settings,
      nightReminderEnabled: !state.settings.nightReminderEnabled,
    },
  };
}

export function toggleKasPaidInState(state: ScheduleAppState, day: DayName): ScheduleAppState {
  const dayData = state.days[day];
  return {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        attributes: {
          ...dayData.attributes,
          kasPaid: !dayData.attributes.kasPaid,
        },
      },
    },
  };
}

export function updateDailyAttributesInState(
  state: ScheduleAppState,
  day: DayName,
  updates: Partial<DailyAttributes>
): ScheduleAppState {
  const dayData = state.days[day];
  return {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        attributes: {
          ...dayData.attributes,
          ...updates,
        },
      },
    },
  };
}

export function addSchoolEventInState(
  state: ScheduleAppState,
  input: { title: string; date: string; category: SchoolEventCategory; note?: string }
): ScheduleAppState {
  const title = input.title.trim();
  if (!title || !input.date) return state;

  const newEvent: SchoolEvent = {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    date: input.date,
    category: input.category,
    note: input.note?.trim() || undefined,
  };

  return {
    ...state,
    schoolEvents: [...state.schoolEvents, newEvent].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export function deleteSchoolEventInState(state: ScheduleAppState, eventId: string): ScheduleAppState {
  return {
    ...state,
    schoolEvents: state.schoolEvents.filter((e) => e.id !== eventId),
  };
}

export function toggleBagItemInState(state: ScheduleAppState, day: DayName, itemId: string): ScheduleAppState {
  const dayData = state.days[day];
  return {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        bagItems: dayData.bagItems.map((item) =>
          item.id === itemId ? { ...item, checked: !item.checked } : item
        ),
      },
    },
  };
}

export function setAllBagItemsInState(state: ScheduleAppState, day: DayName, checked: boolean): ScheduleAppState {
  const dayData = state.days[day];
  return {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        bagItems: dayData.bagItems.map((item) => ({ ...item, checked })),
      },
    },
  };
}

export function addBagItemInState(state: ScheduleAppState, day: DayName, rawLabel: string): ScheduleAppState {
  const label = rawLabel.trim();
  if (!label) return state;

  const dayData = state.days[day];
  const exists = dayData.bagItems.some((item) => item.label.toLowerCase() === label.toLowerCase());
  if (exists) return state;

  const newItem: BagItem = {
    id: `bag-${day.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    checked: false,
  };

  return {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        bagItems: [...dayData.bagItems, newItem],
      },
    },
  };
}

export function removeBagItemInState(state: ScheduleAppState, day: DayName, itemId: string): ScheduleAppState {
  const dayData = state.days[day];
  return {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        bagItems: dayData.bagItems.filter((item) => item.id !== itemId),
      },
    },
  };
}

export function syncDaySubjectsToBag(state: ScheduleAppState, day: DayName): {
  nextState: ScheduleAppState;
  addedCount: number;
} {
  const dayData = state.days[day];
  const nextBagItems = [...dayData.bagItems];
  let addedCount = 0;

  for (const subj of dayData.subjects) {
    for (const equip of subj.equipment) {
      const clean = equip.trim();
      if (!clean) continue;
      const normalized = clean.toLowerCase();
      const alreadyExists = nextBagItems.some(
        (item) =>
          item.label.toLowerCase() === normalized ||
          item.label.toLowerCase().includes(normalized) ||
          normalized.includes(item.label.toLowerCase())
      );
      if (!alreadyExists) {
        nextBagItems.push({
          id: `bag-${day.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: clean,
          checked: false,
        });
        addedCount++;
      }
    }
  }

  return {
    addedCount,
    nextState: {
      ...state,
      days: {
        ...state.days,
        [day]: {
          ...dayData,
          bagItems: nextBagItems,
        },
      },
    },
  };
}

export function syncEquipmentToBag(state: ScheduleAppState, day: DayName, equipmentName: string): {
  nextState: ScheduleAppState;
  action: 'checked' | 'added';
} {
  const normalized = equipmentName.trim().toLowerCase();
  const dayData = state.days[day];
  const existing = dayData.bagItems.find(
    (item) =>
      item.label.toLowerCase() === normalized ||
      item.label.toLowerCase().includes(normalized) ||
      normalized.includes(item.label.toLowerCase())
  );

  if (existing) {
    return {
      nextState: toggleBagItemInState(state, day, existing.id),
      action: 'checked',
    };
  }

  const newItem: BagItem = {
    id: `bag-${day.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: equipmentName.trim(),
    checked: true,
  };

  return {
    nextState: {
      ...state,
      days: {
        ...state.days,
        [day]: {
          ...dayData,
          bagItems: [...dayData.bagItems, newItem],
        },
      },
    },
    action: 'added',
  };
}

export function togglePiketTaskInState(state: ScheduleAppState, day: DayName, taskId: string): ScheduleAppState {
  const dayData = state.days[day];
  return {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        piket: {
          ...dayData.piket,
          tasks: dayData.piket.tasks.map((task) =>
            task.id === taskId ? { ...task, done: !task.done } : task
          ),
        },
      },
    },
  };
}

export function togglePiketMemberInState(state: ScheduleAppState, day: DayName, memberId: string): ScheduleAppState {
  const dayData = state.days[day];
  return {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        piket: {
          ...dayData.piket,
          members: dayData.piket.members.map((member) =>
            member.id === memberId ? { ...member, present: !member.present } : member
          ),
        },
      },
    },
  };
}

export function addPiketTaskInState(state: ScheduleAppState, day: DayName, rawLabel: string): ScheduleAppState {
  const label = rawLabel.trim();
  if (!label) return state;
  const dayData = state.days[day];
  if (dayData.piket.tasks.some((t) => t.label.toLowerCase() === label.toLowerCase())) {
    return state;
  }
  const newTask: PiketTask = {
    id: `piket-${day.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    done: false,
  };
  return {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        piket: {
          ...dayData.piket,
          tasks: [...dayData.piket.tasks, newTask],
        },
      },
    },
  };
}

export function removePiketTaskInState(state: ScheduleAppState, day: DayName, taskId: string): ScheduleAppState {
  const dayData = state.days[day];
  return {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        piket: {
          ...dayData.piket,
          tasks: dayData.piket.tasks.filter((t) => t.id !== taskId),
        },
      },
    },
  };
}

const MEMBER_TONES = ['primary', 'secondary', 'warning', 'neutral'] as const;

export function addPiketMemberInState(state: ScheduleAppState, day: DayName, rawName: string): ScheduleAppState {
  const name = rawName.trim();
  if (!name) return state;
  const dayData = state.days[day];
  if (dayData.piket.members.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
    return state;
  }
  const tone = MEMBER_TONES[dayData.piket.members.length % MEMBER_TONES.length];
  const newMember = {
    id: `member-${day.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    initial: name.charAt(0).toUpperCase(),
    tone,
    present: false,
  };
  return {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        piket: {
          ...dayData.piket,
          members: [...dayData.piket.members, newMember],
        },
      },
    },
  };
}

export function removePiketMemberInState(state: ScheduleAppState, day: DayName, memberId: string): ScheduleAppState {
  const dayData = state.days[day];
  return {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        piket: {
          ...dayData.piket,
          members: dayData.piket.members.filter((m) => m.id !== memberId),
        },
      },
    },
  };
}

export function cycleSubjectStatusInState(
  state: ScheduleAppState,
  day: DayName,
  subjectId: string
): ScheduleAppState {
  const dayData = state.days[day];
  return {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        subjects: dayData.subjects.map((slot) => {
          if (slot.id !== subjectId) return slot;
          const idx = STATUS_CYCLE.indexOf(slot.status);
          const nextStatus = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
          return { ...slot, status: nextStatus };
        }),
      },
    },
  };
}

export function upsertSubjectInState(
  state: ScheduleAppState,
  day: DayName,
  input: Omit<SubjectSlot, 'id'> & { id?: string }
): ScheduleAppState {
  const dayData = state.days[day];
  const subjectId =
    input.id && input.id.trim().length > 0
      ? input.id
      : `subj-${day.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const cleanedEquipment = input.equipment.map((e) => e.trim()).filter(Boolean);
  const cleanedSlot: SubjectSlot = {
    id: subjectId,
    subject: input.subject.trim(),
    room: input.room.trim(),
    startTime: input.startTime.trim(),
    endTime: input.endTime.trim(),
    status: input.status,
    equipment: cleanedEquipment,
  };

  const exists = dayData.subjects.some((s) => s.id === subjectId);
  const updatedSubjects = exists
    ? dayData.subjects.map((s) => (s.id === subjectId ? cleanedSlot : s))
    : [...dayData.subjects, cleanedSlot];

  updatedSubjects.sort((a, b) => a.startTime.localeCompare(b.startTime));

  const nextState: ScheduleAppState = {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        subjects: updatedSubjects,
      },
    },
  };

  return syncDaySubjectsToBag(nextState, day).nextState;
}

export function deleteSubjectInState(state: ScheduleAppState, day: DayName, subjectId: string): ScheduleAppState {
  const dayData = state.days[day];
  return {
    ...state,
    days: {
      ...state.days,
      [day]: {
        ...dayData,
        subjects: dayData.subjects.filter((s) => s.id !== subjectId),
      },
    },
  };
}

export function updateClassNameInState(state: ScheduleAppState, className: string): ScheduleAppState {
  const trimmed = className.trim();
  if (!trimmed) return state;
  return {
    ...state,
    className: trimmed,
  };
}

export function exportScheduleJson(state: ScheduleAppState): string {
  return JSON.stringify(state, null, 2);
}

export function encodeSharePayload(state: ScheduleAppState): string {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeSharePayload(encoded: string):
  | { ok: true; data: ScheduleAppState }
  | { ok: false; error: string } {
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (base64.length % 4)) % 4;
    const padded = base64 + '='.repeat(padLength);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return validateAndParseImportJson(json);
  } catch {
    return { ok: false, error: 'Tautan jadwal tidak valid atau rusak.' };
  }
}

export function validateAndParseImportJson(raw: string):
  | { ok: true; data: ScheduleAppState }
  | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Konten JSON tidak boleh kosong.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'Format JSON tidak valid. Periksa tanda kutip atau koma.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Struktur JSON harus berupa objek JadwalKu.' };
  }

  const defaults = createDefaultScheduleState();
  const obj = parsed as Record<string, unknown>;
  if (typeof obj.className !== 'string' || !obj.className.trim()) {
    return { ok: false, error: 'Properti "className" wajib diisi.' };
  }
  if (!obj.days || typeof obj.days !== 'object') {
    return { ok: false, error: 'Properti "days" tidak ditemukan.' };
  }

  const daysObj = obj.days as Record<string, unknown>;
  const hydratedDays = {} as ScheduleAppState['days'];

  for (const day of DAY_ORDER) {
    const entry = daysObj[day] as Record<string, unknown> | undefined;
    if (!entry || typeof entry !== 'object') {
      return { ok: false, error: `Data hari "${day}" tidak ditemukan dalam JSON.` };
    }
    if (!Array.isArray(entry.subjects) || !Array.isArray(entry.bagItems)) {
      return { ok: false, error: `Data "subjects" atau "bagItems" pada hari ${day} tidak valid.` };
    }
    if (!entry.piket || typeof entry.piket !== 'object') {
      return { ok: false, error: `Data "piket" pada hari ${day} tidak valid.` };
    }

    const defaultDay = defaults.days[day];
    const rawAttributes = entry.attributes as Partial<DailyAttributes> | undefined;

    hydratedDays[day] = {
      ...(entry as unknown as DaySchedule),
      attributes: {
        uniform:
          typeof rawAttributes?.uniform === 'string' && rawAttributes.uniform.trim()
            ? rawAttributes.uniform.trim()
            : defaultDay.attributes.uniform,
        kasAmount:
          typeof rawAttributes?.kasAmount === 'number' && rawAttributes.kasAmount >= 0
            ? rawAttributes.kasAmount
            : defaultDay.attributes.kasAmount,
        kasPaid: Boolean(rawAttributes?.kasPaid),
      },
    };
  }

  const selectedDay =
    typeof obj.selectedDay === 'string' && DAY_ORDER.includes(obj.selectedDay as DayName)
      ? (obj.selectedDay as DayName)
      : 'Rabu';
  const todayDay =
    typeof obj.todayDay === 'string' && DAY_ORDER.includes(obj.todayDay as DayName)
      ? (obj.todayDay as DayName)
      : 'Rabu';
  const tomorrowDay =
    typeof obj.tomorrowDay === 'string' && DAY_ORDER.includes(obj.tomorrowDay as DayName)
      ? (obj.tomorrowDay as DayName)
      : 'Kamis';

  const rawSettings = obj.settings as Partial<ScheduleAppState['settings']> | undefined;

  return {
    ok: true,
    data: {
      version: 2,
      className: obj.className.trim(),
      todayDay,
      tomorrowDay,
      selectedDay,
      settings: {
        autoTomorrowAfter15:
          typeof rawSettings?.autoTomorrowAfter15 === 'boolean'
            ? rawSettings.autoTomorrowAfter15
            : true,
        nightReminderEnabled:
          typeof rawSettings?.nightReminderEnabled === 'boolean'
            ? rawSettings.nightReminderEnabled
            : true,
      },
      schoolEvents: Array.isArray(obj.schoolEvents)
        ? (obj.schoolEvents as SchoolEvent[])
        : defaults.schoolEvents,
      days: hydratedDays,
    },
  };
}

export function loadScheduleState(currentHour = new Date().getHours()): {
  state: ScheduleAppState;
  importedFromLink: boolean;
  autoSwitchedToTomorrow: boolean;
} {
  const fallback = createDefaultScheduleState();
  if (typeof window === 'undefined') {
    return { state: fallback, importedFromLink: false, autoSwitchedToTomorrow: false };
  }

  try {
    const params = new URLSearchParams(window.location.search);
    const sharedParam = params.get('jadwal');
    if (sharedParam) {
      const decoded = decodeSharePayload(sharedParam);
      if (decoded.ok) {
        const autoSwitched =
          decoded.data.settings.autoTomorrowAfter15 &&
          isAfterThreePm(currentHour) &&
          decoded.data.selectedDay === decoded.data.todayDay;
        const resolvedState = autoSwitched
          ? { ...decoded.data, selectedDay: decoded.data.tomorrowDay }
          : decoded.data;
        return { state: resolvedState, importedFromLink: true, autoSwitchedToTomorrow: autoSwitched };
      }
    }
  } catch {
    // Ignore malformed query string
  }

  if (!window.localStorage) {
    return { state: fallback, importedFromLink: false, autoSwitchedToTomorrow: false };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const autoSwitched = fallback.settings.autoTomorrowAfter15 && isAfterThreePm(currentHour);
      return {
        state: autoSwitched ? { ...fallback, selectedDay: fallback.tomorrowDay } : fallback,
        importedFromLink: false,
        autoSwitchedToTomorrow: autoSwitched,
      };
    }
    const result = validateAndParseImportJson(raw);
    const baseState = result.ok ? result.data : fallback;
    const autoSwitched =
      baseState.settings.autoTomorrowAfter15 &&
      isAfterThreePm(currentHour) &&
      baseState.selectedDay === baseState.todayDay;
    return {
      state: autoSwitched ? { ...baseState, selectedDay: baseState.tomorrowDay } : baseState,
      importedFromLink: false,
      autoSwitchedToTomorrow: autoSwitched,
    };
  } catch {
    return { state: fallback, importedFromLink: false, autoSwitchedToTomorrow: false };
  }
}

export function saveScheduleState(state: ScheduleAppState): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors safely
  }
}
