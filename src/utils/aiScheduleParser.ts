import { DAY_ORDER } from '../data/defaultSchedule';
import type { DayName, ScheduleAppState, SubjectSlot, SubjectStatus } from '../types/schedule';
import { syncDaySubjectsToBag } from './scheduleLogic';

export interface AiLegendItem {
  code: string;
  name: string;
}

export interface AiPeriodSlotHeader {
  period: string;
  time: string;
}

export interface AiPeriodTimeHeaderGroup {
  appliesToDays: string[];
  slots: AiPeriodSlotHeader[];
}

export interface AiAnalysisResult {
  schoolTitle: string;
  detectedClasses: string[];
  daysPresent: string[];
  subjectLegend: AiLegendItem[];
  teacherLegend: AiLegendItem[];
  periodTimeHeaders?: AiPeriodTimeHeaderGroup[];
  analysisNotes: string;
}

export interface AiExtractedSubject {
  startTime: string;
  endTime: string;
  subject: string;
  room: string;
  equipment: string[];
}

export interface AiExtractedDay {
  day: string;
  uniform?: string;
  subjects: AiExtractedSubject[];
}

export interface AiExtractedSchedule {
  className: string;
  days: AiExtractedDay[];
}

const ROMAN_TO_ARABIC: Record<string, string> = {
  xii: '12',
  xi: '11',
  x: '10',
  ix: '9',
  viii: '8',
  vii: '7',
  vi: '6',
  v: '5',
  iv: '4',
  iii: '3',
  ii: '2',
  i: '1',
};

const ARABIC_TO_ROMAN: Record<string, string> = {
  '12': 'XII',
  '11': 'XI',
  '10': 'X',
  '9': 'IX',
  '8': 'VIII',
  '7': 'VII',
  '6': 'VI',
  '5': 'V',
  '4': 'IV',
  '3': 'III',
  '2': 'II',
  '1': 'I',
};

/**
 * Normalizes a class token such as "9A", "IX-A", "ix a", "kelas 8b" into canonical tokens
 * so flexible student input reliably matches detected school class names.
 */
export function normalizeClassToken(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/^kelas\s+/i, '')
    .replace(/[^a-z0-9]/g, '');

  const romanPrefixMatch = cleaned.match(/^(xii|xi|x|ix|viii|vii|vi|iv|iii|ii|v|i)([a-z0-9]*)$/);
  if (romanPrefixMatch) {
    const [, roman, rest] = romanPrefixMatch;
    const arabic = ROMAN_TO_ARABIC[roman] ?? roman;
    return `${arabic}${rest}`;
  }
  return cleaned;
}

export function formatFriendlyClassDisplay(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/^(1[0-2]|[1-9])[\s\-_]?([a-zA-Z0-9]+)$/);
  if (match) {
    const [, num, section] = match;
    const roman = ARABIC_TO_ROMAN[num];
    if (roman) {
      return `${roman}-${section.toUpperCase()}`;
    }
  }
  return trimmed.toUpperCase();
}

export function matchClassInput(input: string, detectedClasses: string[]): {
  matchedClass: string;
  isExactDetected: boolean;
} {
  const trimmed = input.trim();
  if (!trimmed) {
    return { matchedClass: '', isExactDetected: false };
  }

  const exactDirect = detectedClasses.find(
    (c) => c.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (exactDirect) {
    return { matchedClass: exactDirect, isExactDetected: true };
  }

  const normalizedInput = normalizeClassToken(trimmed);
  const normalizedMatch = detectedClasses.find(
    (c) => normalizeClassToken(c) === normalizedInput
  );
  if (normalizedMatch) {
    return { matchedClass: normalizedMatch, isExactDetected: true };
  }

  return {
    matchedClass: formatFriendlyClassDisplay(trimmed),
    isExactDetected: false,
  };
}

export function normalizeDayName(raw: string): DayName | null {
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  if (clean === 'senin') return 'Senin';
  if (clean === 'selasa') return 'Selasa';
  if (clean === 'rabu') return 'Rabu';
  if (clean === 'kamis') return 'Kamis';
  if (clean === 'jumat' || clean === 'jumaat') return 'Jumat';
  if (clean === 'sabtu') return 'Sabtu';
  return null;
}

export function normalizeTimeString(raw: string): string {
  const digitsMatch = raw.trim().match(/(\d{1,2})[:.](\d{2})/);
  if (!digitsMatch) return raw.trim() || '07:00';
  const hh = digitsMatch[1].padStart(2, '0');
  const mm = digitsMatch[2].padStart(2, '0');
  return `${hh}:${mm}`;
}

function inferDefaultStatus(startTime: string, subject: string): SubjectStatus {
  const lower = subject.toLowerCase();
  if (
    lower.includes('ekskul') ||
    lower.includes('pramuka') ||
    lower.includes('pengembangan diri') ||
    lower.includes('h-w') ||
    lower.includes('muhadloroh')
  ) {
    return 'Ekskul';
  }
  if (startTime >= '12:00') {
    return 'Siang';
  }
  return 'Terjadwal';
}

export function normalizeAiAnalysis(raw: unknown): AiAnalysisResult {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const detectedClasses = Array.isArray(obj.detectedClasses)
    ? Array.from(
        new Set(
          obj.detectedClasses
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim())
            .filter(Boolean)
        )
      )
    : [];

  const daysPresent = Array.isArray(obj.daysPresent)
    ? Array.from(
        new Set(
          obj.daysPresent
            .filter((d): d is string => typeof d === 'string')
            .map((d) => normalizeDayName(d))
            .filter((d): d is DayName => d !== null)
        )
      )
    : [];

  const parseLegend = (val: unknown): AiLegendItem[] =>
    Array.isArray(val)
      ? val
          .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === 'object'))
          .map((v) => ({
            code: typeof v.code === 'string' ? v.code.trim() : '',
            name: typeof v.name === 'string' ? v.name.trim() : '',
          }))
          .filter((v) => v.code && v.name)
      : [];

  const rawHeaders = Array.isArray(obj.periodTimeHeaders) ? obj.periodTimeHeaders : [];
  const periodTimeHeaders: AiPeriodTimeHeaderGroup[] = rawHeaders
    .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
    .map((h) => ({
      appliesToDays: Array.isArray(h.appliesToDays)
        ? h.appliesToDays
            .filter((d): d is string => typeof d === 'string')
            .map((d) => normalizeDayName(d) ?? d.trim())
            .filter(Boolean)
        : [],
      slots: Array.isArray(h.slots)
        ? h.slots
            .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
            .map((s) => ({
              period: typeof s.period === 'string' ? s.period.trim() : String(s.period ?? '').trim(),
              time: typeof s.time === 'string' ? s.time.trim() : '',
            }))
            .filter((s) => s.period && s.time)
        : [],
    }))
    .filter((h) => h.slots.length > 0);

  return {
    schoolTitle:
      typeof obj.schoolTitle === 'string' && obj.schoolTitle.trim()
        ? obj.schoolTitle.trim()
        : 'Jadwal Pelajaran Sekolah',
    detectedClasses,
    daysPresent,
    subjectLegend: parseLegend(obj.subjectLegend),
    teacherLegend: parseLegend(obj.teacherLegend),
    periodTimeHeaders,
    analysisNotes:
      typeof obj.analysisNotes === 'string' && obj.analysisNotes.trim()
        ? obj.analysisNotes.trim()
        : `Terdeteksi ${detectedClasses.length} kelas dalam dokumen jadwal.`,
  };
}

export function normalizeAiExtractedSchedule(
  raw: unknown,
  fallbackClassName: string
): AiExtractedSchedule {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const className =
    typeof obj.className === 'string' && obj.className.trim()
      ? obj.className.trim()
      : fallbackClassName;

  const rawDays = Array.isArray(obj.days) ? obj.days : [];
  const days: AiExtractedDay[] = [];

  for (const rawDay of rawDays) {
    if (!rawDay || typeof rawDay !== 'object') continue;
    const dObj = rawDay as Record<string, unknown>;
    const normalizedDay = typeof dObj.day === 'string' ? normalizeDayName(dObj.day) : null;
    if (!normalizedDay) continue;

    const rawSubjects = Array.isArray(dObj.subjects) ? dObj.subjects : [];
    const subjects: AiExtractedSubject[] = rawSubjects
      .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
      .map((s) => {
        const subjectName = typeof s.subject === 'string' ? s.subject.trim() : '';
        const room = typeof s.room === 'string' ? s.room.trim() : 'Guru Pengampu';
        const startTime = typeof s.startTime === 'string' ? normalizeTimeString(s.startTime) : '07:00';
        const endTime = typeof s.endTime === 'string' ? normalizeTimeString(s.endTime) : '08:00';
        const equipment = Array.isArray(s.equipment)
          ? Array.from(
              new Set(
                s.equipment
                  .filter((e): e is string => typeof e === 'string')
                  .map((e) => e.trim())
                  .filter(Boolean)
              )
            )
          : subjectName
            ? [`Buku ${subjectName}`]
            : [];
        return {
          startTime,
          endTime,
          subject: subjectName,
          room: room || 'Ruang Kelas',
          equipment,
        };
      })
      .filter((s) => s.subject.length > 0)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    days.push({
      day: normalizedDay,
      uniform: typeof dObj.uniform === 'string' && dObj.uniform.trim() ? dObj.uniform.trim() : undefined,
      subjects,
    });
  }

  return { className, days };
}

export function applyAiExtractedScheduleToState(
  currentState: ScheduleAppState,
  extracted: AiExtractedSchedule,
  replaceExisting = true
): {
  nextState: ScheduleAppState;
  totalSubjectsAdded: number;
  totalBagItems: number;
  firstPopulatedDay: DayName | null;
} {
  let nextDays = { ...currentState.days };
  let totalSubjectsAdded = 0;
  let firstPopulatedDay: DayName | null = null;

  if (replaceExisting) {
    for (const day of DAY_ORDER) {
      nextDays[day] = {
        ...nextDays[day],
        subjects: [],
        bagItems: [],
        summaryLabel: 'Kosong',
      };
    }
  }

  const stamp = Date.now();
  for (const aiDay of extracted.days) {
    const dayName = normalizeDayName(aiDay.day);
    if (!dayName) continue;

    const mappedSubjects: SubjectSlot[] = aiDay.subjects.map((slot, idx) => ({
      id: `ai-${dayName.toLowerCase()}-${stamp}-${idx}`,
      startTime: slot.startTime,
      endTime: slot.endTime,
      room: slot.room,
      subject: slot.subject,
      status: inferDefaultStatus(slot.startTime, slot.subject),
      equipment: slot.equipment,
    }));

    const existingSubjects = replaceExisting ? [] : nextDays[dayName].subjects;
    const mergedSubjects = [...existingSubjects, ...mappedSubjects].sort((a, b) =>
      a.startTime.localeCompare(b.startTime)
    );

    totalSubjectsAdded += mappedSubjects.length;
    if (!firstPopulatedDay && mergedSubjects.length > 0) {
      firstPopulatedDay = dayName;
    }

    nextDays[dayName] = {
      ...nextDays[dayName],
      summaryLabel: mergedSubjects.length > 0 ? `${mergedSubjects.length} Mapel` : 'Kosong',
      attributes: {
        ...nextDays[dayName].attributes,
        uniform: aiDay.uniform ?? nextDays[dayName].attributes.uniform,
      },
      subjects: mergedSubjects,
    };
  }

  const displayClass = extracted.className.toLowerCase().startsWith('kelas')
    ? extracted.className
    : `Kelas ${extracted.className}`;

  let nextState: ScheduleAppState = {
    ...currentState,
    className: displayClass,
    selectedDay:
      nextDays[currentState.selectedDay].subjects.length > 0
        ? currentState.selectedDay
        : firstPopulatedDay ?? currentState.selectedDay,
    days: nextDays,
  };

  let totalBagItems = 0;
  for (const day of DAY_ORDER) {
    nextState = syncDaySubjectsToBag(nextState, day).nextState;
    totalBagItems += nextState.days[day].bagItems.length;
  }

  return {
    nextState,
    totalSubjectsAdded,
    totalBagItems,
    firstPopulatedDay,
  };
}
