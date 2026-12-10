import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultScheduleState } from '../data/defaultSchedule';
import {
  applyAiExtractedScheduleToState,
  matchClassInput,
  normalizeAiAnalysis,
  normalizeAiExtractedSchedule,
  normalizeClassToken,
  normalizeDayName,
  normalizeTimeString,
} from './aiScheduleParser';

test('normalizeClassToken and matchClassInput match flexible student input like 9A to IX-A', () => {
  const detected = ['VII-A', 'VII-B', 'VII-C', 'VIII-A', 'VIII-B', 'VIII-C', 'IX-A', 'IX-B', 'IX-C'];

  assert.equal(normalizeClassToken('9A'), '9a');
  assert.equal(normalizeClassToken('IX-A'), '9a');
  assert.equal(normalizeClassToken('kelas 8 b'), '8b');

  assert.deepEqual(matchClassInput('9A', detected), {
    matchedClass: 'IX-A',
    isExactDetected: true,
  });
  assert.deepEqual(matchClassInput('vii c', detected), {
    matchedClass: 'VII-C',
    isExactDetected: true,
  });
  assert.deepEqual(matchClassInput('8B', detected), {
    matchedClass: 'VIII-B',
    isExactDetected: true,
  });
  assert.deepEqual(matchClassInput('10A', detected), {
    matchedClass: 'X-A',
    isExactDetected: false,
  });
});

test('normalizeDayName and normalizeTimeString handle Indonesian schedule variants cleanly', () => {
  assert.equal(normalizeDayName("Jum'at"), 'Jumat');
  assert.equal(normalizeDayName('Jumat'), 'Jumat');
  assert.equal(normalizeDayName('SENIN'), 'Senin');
  assert.equal(normalizeDayName('Minggu'), null);

  assert.equal(normalizeTimeString('07.50'), '07:50');
  assert.equal(normalizeTimeString('7:10'), '07:10');
});

test('normalizeAiAnalysis and normalizeAiExtractedSchedule sanitize AI payloads reliably', () => {
  const analysis = normalizeAiAnalysis({
    schoolTitle: 'SMP Muhammadiyah — Semester Genap 2026/2027',
    detectedClasses: ['VII-A', 'VIII-B', 'IX-A', 'IX-A'],
    daysPresent: ['Senin', "Jum'at"],
    subjectLegend: [{ code: 'D', name: 'Bahasa Inggris' }],
    teacherLegend: [{ code: '14', name: 'Cahyo Turlaksono, S.Pd' }],
  });

  assert.deepEqual(analysis.detectedClasses, ['VII-A', 'VIII-B', 'IX-A']);
  assert.deepEqual(analysis.daysPresent, ['Senin', 'Jumat']);
  assert.equal(analysis.subjectLegend[0].name, 'Bahasa Inggris');

  const extracted = normalizeAiExtractedSchedule(
    {
      className: 'IX-A',
      days: [
        {
          day: "Jum'at",
          uniform: 'Busana Muslim / Pramuka',
          subjects: [
            {
              startTime: '08.50',
              endTime: '10.00',
              subject: 'IPS',
              room: 'Mustika D.N.F., S.Pd., Gr.',
              equipment: ['Buku Paket IPS', 'Atlas'],
            },
            {
              startTime: '07.40',
              endTime: '08.50',
              subject: 'Tahfidz Al Qur’an',
              room: 'Guru Tahfidz',
              equipment: ["Al-Qur'an"],
            },
          ],
        },
      ],
    },
    'IX-A'
  );

  assert.equal(extracted.days.length, 1);
  assert.equal(extracted.days[0].day, 'Jumat');
  assert.equal(extracted.days[0].subjects[0].startTime, '07:40');
  assert.equal(extracted.days[0].subjects[1].subject, 'IPS');
});

test('applyAiExtractedScheduleToState populates subjects, uniform, className, and auto-creates bag items', () => {
  const base = createDefaultScheduleState();
  const extracted = normalizeAiExtractedSchedule(
    {
      className: 'IX-A',
      days: [
        {
          day: 'Senin',
          uniform: 'Putih Biru',
          subjects: [
            {
              startTime: '07:50',
              endTime: '09:10',
              subject: 'Bahasa Inggris',
              room: 'Cahyo Turlaksono, S.Pd',
              equipment: ['Buku Paket Bahasa Inggris', 'Kamus Bahasa Inggris'],
            },
            {
              startTime: '09:10',
              endTime: '09:50',
              subject: 'Matematika',
              room: 'Siti Aminah, S.Pd',
              equipment: ['Buku Paket Matematika', 'Penggaris'],
            },
          ],
        },
      ],
    },
    'IX-A'
  );

  const result = applyAiExtractedScheduleToState(base, extracted, true);
  assert.equal(result.totalSubjectsAdded, 2);
  assert.equal(result.totalBagItems, 4);
  assert.equal(result.firstPopulatedDay, 'Senin');
  assert.equal(result.nextState.className, 'Kelas IX-A');
  assert.equal(result.nextState.days.Senin.attributes.uniform, 'Putih Biru');
  assert.equal(result.nextState.days.Senin.subjects.length, 2);
  assert.equal(result.nextState.days.Senin.bagItems.length, 4);
});
