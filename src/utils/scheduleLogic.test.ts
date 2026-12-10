import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultScheduleState } from '../data/defaultSchedule';
import {
  addBagItemInState,
  addPiketMemberInState,
  addPiketTaskInState,
  addSchoolEventInState,
  cycleSubjectStatusInState,
  decodeSharePayload,
  deleteSchoolEventInState,
  deleteSubjectInState,
  encodeSharePayload,
  exportScheduleJson,
  getBagProgress,
  getDayBadgeText,
  getDaysUntilDate,
  getNighttimeReminderSummary,
  getPiketProgress,
  getUpcomingSchoolEvents,
  isAfterThreePm,
  removeBagItemInState,
  removePiketMemberInState,
  removePiketTaskInState,
  resolveEffectiveSelectedDay,
  selectDayInState,
  setSmartModeInState,
  syncDaySubjectsToBag,
  syncEquipmentToBag,
  toggleBagItemInState,
  toggleKasPaidInState,
  togglePiketMemberInState,
  togglePiketTaskInState,
  updateDailyAttributesInState,
  upsertSubjectInState,
  validateAndParseImportJson,
} from './scheduleLogic';

test('default schedule starts completely empty across subjects, bag items, piket, and school events', () => {
  const state = createDefaultScheduleState();
  assert.equal(state.days.Rabu.subjects.length, 0);
  assert.equal(state.days.Rabu.bagItems.length, 0);
  assert.equal(state.days.Rabu.piket.tasks.length, 0);
  assert.equal(state.days.Rabu.piket.members.length, 0);
  assert.equal(state.schoolEvents.length, 0);
  assert.equal(getDayBadgeText(state.days.Rabu), 'Kosong');
  assert.deepEqual(getBagProgress(state.days.Rabu.bagItems), { checked: 0, total: 0, percent: 0 });
});

test('smart mode switches selectedDay between today (Rabu) and tomorrow (Kamis) and auto-switches after 15:00', () => {
  let state = createDefaultScheduleState();
  assert.equal(isAfterThreePm(14), false);
  assert.equal(isAfterThreePm(15), true);
  assert.equal(resolveEffectiveSelectedDay(state, 10), 'Rabu');
  assert.equal(resolveEffectiveSelectedDay(state, 16), 'Kamis');

  state = setSmartModeInState(state, 'tomorrow');
  assert.equal(state.selectedDay, 'Kamis');
  assert.equal(state.days[state.selectedDay].dateLabel, 'Kamis, 11 Desember 2026');

  state = setSmartModeInState(state, 'today');
  assert.equal(state.selectedDay, 'Rabu');
});

test('adding, toggling, and removing bag items updates progress accurately from empty state', () => {
  let state = createDefaultScheduleState();
  state = addBagItemInState(state, 'Rabu', 'Buku Paket MTK');
  state = addBagItemInState(state, 'Rabu', 'Kalkulator');
  assert.equal(state.days.Rabu.bagItems.length, 2);

  const firstId = state.days.Rabu.bagItems[0].id;
  state = toggleBagItemInState(state, 'Rabu', firstId);
  assert.deepEqual(getBagProgress(state.days.Rabu.bagItems), {
    checked: 1,
    total: 2,
    percent: 50,
  });

  state = removeBagItemInState(state, 'Rabu', state.days.Rabu.bagItems[1].id);
  assert.deepEqual(getBagProgress(state.days.Rabu.bagItems), {
    checked: 1,
    total: 1,
    percent: 100,
  });
});

test('syncEquipmentToBag and syncDaySubjectsToBag connect subject equipment to bag checklist', () => {
  let state = createDefaultScheduleState();
  state = upsertSubjectInState(state, 'Rabu', {
    subject: 'Penjas',
    room: 'Lapangan',
    startTime: '08:30',
    endTime: '10:00',
    status: 'Terjadwal',
    equipment: ['Baju Olahraga', 'Sepatu Kets'],
  });
  assert.equal(state.days.Rabu.bagItems.length, 2);

  const matchResult = syncEquipmentToBag(state, 'Rabu', 'Sepatu Kets');
  assert.equal(matchResult.action, 'checked');
  const sepatu = matchResult.nextState.days.Rabu.bagItems.find((b) => b.label === 'Sepatu Kets');
  assert.equal(sepatu?.checked, true);

  const syncedDay = syncDaySubjectsToBag(matchResult.nextState, 'Rabu');
  assert.equal(syncedDay.addedCount, 0);
});

test('daily uniform & kas attributes update and toggle paid status', () => {
  let state = createDefaultScheduleState();
  state = updateDailyAttributesInState(state, 'Rabu', {
    uniform: 'Batik Merah Putih',
    kasAmount: 5000,
  });
  assert.equal(state.days.Rabu.attributes.uniform, 'Batik Merah Putih');
  assert.equal(state.days.Rabu.attributes.kasAmount, 5000);
  assert.equal(state.days.Rabu.attributes.kasPaid, false);

  state = toggleKasPaidInState(state, 'Rabu');
  assert.equal(state.days.Rabu.attributes.kasPaid, true);
});

test('nighttime reminder summary reflects updated tomorrow data', () => {
  let state = createDefaultScheduleState();
  state = updateDailyAttributesInState(state, 'Kamis', { uniform: 'Batik Khas Daerah' });
  state = addBagItemInState(state, 'Kamis', 'Buku Paket');
  const summary = getNighttimeReminderSummary(state);
  assert.equal(summary.tomorrowDay, 'Kamis');
  assert.equal(summary.uniform, 'Batik Khas Daerah');
  assert.equal(summary.unpackedCount, 1);
  assert.equal(summary.totalBagCount, 1);
});

test('school calendar countdowns calculate days remaining and support add/delete', () => {
  let state = createDefaultScheduleState();
  assert.equal(getDaysUntilDate('2026-12-14', '2026-12-10'), 4);

  state = addSchoolEventInState(state, {
    title: 'Ujian Praktik Kimia',
    date: '2026-12-16',
    category: 'Ujian',
    note: 'Bawa jas lab',
  });
  assert.equal(state.schoolEvents.length, 1);
  const upcoming = getUpcomingSchoolEvents(state.schoolEvents, '2026-12-10');
  assert.equal(upcoming[0].daysRemaining, 6);

  state = deleteSchoolEventInState(state, state.schoolEvents[0].id);
  assert.equal(state.schoolEvents.length, 0);
});

test('adding, toggling, and removing piket tasks and members works from empty state', () => {
  let state = createDefaultScheduleState();
  state = addPiketTaskInState(state, 'Rabu', 'Menyapu lantai');
  state = addPiketTaskInState(state, 'Rabu', 'Buang sampah');
  assert.equal(state.days.Rabu.piket.tasks.length, 2);

  state = togglePiketTaskInState(state, 'Rabu', state.days.Rabu.piket.tasks[0].id);
  assert.deepEqual(getPiketProgress(state.days.Rabu.piket.tasks), {
    done: 1,
    total: 2,
    allDone: false,
  });

  state = removePiketTaskInState(state, 'Rabu', state.days.Rabu.piket.tasks[1].id);
  assert.deepEqual(getPiketProgress(state.days.Rabu.piket.tasks), {
    done: 1,
    total: 1,
    allDone: true,
  });

  state = addPiketMemberInState(state, 'Rabu', 'Raka');
  assert.equal(state.days.Rabu.piket.members.length, 1);
  state = togglePiketMemberInState(state, 'Rabu', state.days.Rabu.piket.members[0].id);
  assert.equal(state.days.Rabu.piket.members[0].present, true);
  state = removePiketMemberInState(state, 'Rabu', state.days.Rabu.piket.members[0].id);
  assert.equal(state.days.Rabu.piket.members.length, 0);
});

test('adding, editing, cycling status, and deleting subjects updates timeline, bag items, and day badge', () => {
  let state = createDefaultScheduleState();
  state = selectDayInState(state, 'Rabu');

  state = upsertSubjectInState(state, 'Rabu', {
    subject: 'Fisika Tambahan',
    room: 'Lab Fisika',
    startTime: '06:30',
    endTime: '07:00',
    status: 'Terjadwal',
    equipment: ['Modul Optika'],
  });
  assert.equal(state.days.Rabu.subjects.length, 1);
  assert.equal(state.days.Rabu.subjects[0].subject, 'Fisika Tambahan');
  assert.equal(getDayBadgeText(state.days.Rabu), '1 Mapel');
  assert.ok(state.days.Rabu.bagItems.some((b) => b.label === 'Modul Optika'));

  const addedId = state.days.Rabu.subjects[0].id;
  state = cycleSubjectStatusInState(state, 'Rabu', addedId);
  assert.equal(state.days.Rabu.subjects[0].status, 'Berlangsung');

  state = deleteSubjectInState(state, 'Rabu', addedId);
  assert.equal(state.days.Rabu.subjects.length, 0);
  assert.equal(getDayBadgeText(state.days.Rabu), 'Kosong');
});

test('exportScheduleJson, share payload, and validateAndParseImportJson round-trip cleanly', () => {
  let state = createDefaultScheduleState();
  state = updateDailyAttributesInState(state, 'Rabu', { uniform: 'Putih Abu' });
  const json = exportScheduleJson(state);
  const parsed = validateAndParseImportJson(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.className, 'Kelas Saya');
    assert.equal(parsed.data.days.Rabu.subjects.length, 0);
  }

  const encoded = encodeSharePayload(state);
  const decoded = decodeSharePayload(encoded);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.data.days.Rabu.attributes.uniform, 'Putih Abu');
  }

  const badJson = validateAndParseImportJson('{ invalid');
  assert.equal(badJson.ok, false);

  const missingDays = validateAndParseImportJson(JSON.stringify({ className: 'XI' }));
  assert.equal(missingDays.ok, false);
});
