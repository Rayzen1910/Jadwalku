/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AiImportModal } from './components/AiImportModal';
import { EditAttributesModal } from './components/EditAttributesModal';
import { EditClassModal } from './components/EditClassModal';
import { EditSubjectModal } from './components/EditSubjectModal';
import { MobileHeader } from './components/MobileHeader';
import { NightReminderModal } from './components/NightReminderModal';
import { RightPanel } from './components/RightPanel';
import { ScheduleTimeline } from './components/ScheduleTimeline';
import { SchoolCalendarModal } from './components/SchoolCalendarModal';
import { Sidebar } from './components/Sidebar';
import { SyncJsonModal } from './components/SyncJsonModal';
import { createDefaultScheduleState } from './data/defaultSchedule';
import { applyAiExtractedScheduleToState, type AiExtractedSchedule } from './utils/aiScheduleParser';
import type {
  DailyAttributes,
  DayName,
  ScheduleAppState,
  SchoolEventCategory,
  SmartMode,
  SubjectSlot,
  SubjectStatus,
} from './types/schedule';
import {
  addBagItemInState,
  addPiketMemberInState,
  addPiketTaskInState,
  addSchoolEventInState,
  cycleSubjectStatusInState,
  deleteSchoolEventInState,
  deleteSubjectInState,
  getSmartModeForDay,
  isNighttimeHour,
  loadScheduleState,
  removeBagItemInState,
  removePiketMemberInState,
  removePiketTaskInState,
  saveScheduleState,
  selectDayInState,
  setAllBagItemsInState,
  setSmartModeInState,
  syncDaySubjectsToBag,
  syncEquipmentToBag,
  toggleAutoTomorrowSetting,
  toggleBagItemInState,
  toggleKasPaidInState,
  toggleNightReminderSetting,
  togglePiketMemberInState,
  togglePiketTaskInState,
  updateClassNameInState,
  updateDailyAttributesInState,
  upsertSubjectInState,
} from './utils/scheduleLogic';

export default function App() {
  const [bootResult] = useState(() => loadScheduleState());
  const [state, setState] = useState<ScheduleAppState>(bootResult.state);
  const [isEditMode, setIsEditMode] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(() => {
    if (bootResult.importedFromLink) {
      return `Jadwal kelas "${bootResult.state.className}" berhasil dimuat dari tautan berbagi.`;
    }
    const tomorrow = bootResult.state.days[bootResult.state.tomorrowDay];
    const hasTomorrowData = tomorrow.subjects.length > 0 || tomorrow.bagItems.length > 0;
    if (bootResult.autoSwitchedToTomorrow && hasTomorrowData) {
      return `Mode Pintar otomatis beralih ke persiapan besok (${bootResult.state.tomorrowDay}) karena sudah lewat pukul 15.00.`;
    }
    if (
      bootResult.state.settings.nightReminderEnabled &&
      hasTomorrowData &&
      isNighttimeHour(new Date().getHours())
    ) {
      return `Pengingat Malam: Siapkan seragam ${tomorrow.attributes.uniform} untuk ${bootResult.state.tomorrowDay}.`;
    }
    return null;
  });

  const [isAiImportModalOpen, setIsAiImportModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);
  const [isNightReminderOpen, setIsNightReminderOpen] = useState(false);
  const [isAttributesModalOpen, setIsAttributesModalOpen] = useState(false);
  const [subjectModalState, setSubjectModalState] = useState<{
    isOpen: boolean;
    editingSlot: SubjectSlot | null;
  }>({ isOpen: false, editingSlot: null });

  useEffect(() => {
    saveScheduleState(state);
  }, [state]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  const activeDay = state.selectedDay;
  const activeDaySchedule = state.days[activeDay];
  const smartMode = getSmartModeForDay(state, activeDay);

  const handleSelectMode = (mode: SmartMode) => {
    setState((prev) => setSmartModeInState(prev, mode));
  };

  const handleSelectDay = (day: DayName) => {
    setState((prev) => selectDayInState(prev, day));
  };

  const handleToggleEditMode = () => {
    setIsEditMode((prev) => {
      const next = !prev;
      showToast(
        next
          ? 'Mode Edit Jadwal aktif — tambah, ubah, atau hapus mapel.'
          : 'Perubahan jadwal disimpan secara lokal.'
      );
      return next;
    });
  };

  const handleCycleSubjectStatus = (subjectId: string) => {
    setState((prev) => cycleSubjectStatusInState(prev, activeDay, subjectId));
  };

  const handleSyncEquipmentToBag = (equipmentName: string) => {
    setState((prev) => {
      const { nextState, action } = syncEquipmentToBag(prev, activeDay, equipmentName);
      showToast(
        action === 'added'
          ? `"${equipmentName}" ditambahkan & ditandai siap di tas.`
          : `Status "${equipmentName}" diperbarui di checklist tas.`
      );
      return nextState;
    });
  };

  const handleSyncDaySubjectsToBag = () => {
    setState((prev) => {
      const { nextState, addedCount } = syncDaySubjectsToBag(prev, activeDay);
      showToast(
        addedCount > 0
          ? `${addedCount} perlengkapan dari mapel ${activeDay} ditambahkan ke checklist tas.`
          : `Belum ada perlengkapan baru dari mapel ${activeDay} untuk disinkronkan.`
      );
      return nextState;
    });
  };

  const handleToggleKasPaid = () => {
    setState((prev) => {
      const next = toggleKasPaidInState(prev, activeDay);
      const isPaid = next.days[activeDay].attributes.kasPaid;
      showToast(
        isPaid
          ? `Uang kas hari ${activeDay} ditandai lunas.`
          : `Status uang kas hari ${activeDay} dikembalikan ke belum lunas.`
      );
      return next;
    });
  };

  const handleSaveAttributes = (updates: Partial<DailyAttributes>) => {
    setState((prev) => updateDailyAttributesInState(prev, activeDay, updates));
    showToast(`Seragam dan uang kas hari ${activeDay} diperbarui.`);
  };

  const handleSaveSubject = (data: {
    id?: string;
    subject: string;
    room: string;
    startTime: string;
    endTime: string;
    status: SubjectStatus;
    equipment: string[];
  }) => {
    setState((prev) => upsertSubjectInState(prev, activeDay, data));
    setSubjectModalState({ isOpen: false, editingSlot: null });
    showToast(
      data.id
        ? `Mapel "${data.subject}" diperbarui & perlengkapan disinkronkan.`
        : `Mapel "${data.subject}" ditambahkan ke hari ${activeDay}.`
    );
  };

  const handleDeleteSubject = (slot: SubjectSlot) => {
    setState((prev) => deleteSubjectInState(prev, activeDay, slot.id));
    showToast(`Mapel "${slot.subject}" dihapus dari hari ${activeDay}.`);
  };

  const handleToggleBagItem = (itemId: string) => {
    setState((prev) => toggleBagItemInState(prev, activeDay, itemId));
  };

  const handleAddBagItem = (label: string) => {
    setState((prev) => addBagItemInState(prev, activeDay, label));
    showToast(`"${label}" ditambahkan ke checklist tas.`);
  };

  const handleRemoveBagItem = (itemId: string) => {
    setState((prev) => removeBagItemInState(prev, activeDay, itemId));
  };

  const handleSetAllBagItems = (checked: boolean) => {
    setState((prev) => setAllBagItemsInState(prev, activeDay, checked));
  };

  const handleTogglePiketTask = (taskId: string) => {
    setState((prev) => togglePiketTaskInState(prev, activeDay, taskId));
  };

  const handleAddPiketTask = (label: string) => {
    setState((prev) => addPiketTaskInState(prev, activeDay, label));
    showToast(`Tugas piket "${label}" ditambahkan.`);
  };

  const handleRemovePiketTask = (taskId: string) => {
    setState((prev) => removePiketTaskInState(prev, activeDay, taskId));
  };

  const handleTogglePiketMember = (memberId: string) => {
    setState((prev) => togglePiketMemberInState(prev, activeDay, memberId));
  };

  const handleAddPiketMember = (name: string) => {
    setState((prev) => addPiketMemberInState(prev, activeDay, name));
    showToast(`${name} ditambahkan ke regu piket ${activeDay}.`);
  };

  const handleRemovePiketMember = (memberId: string) => {
    setState((prev) => removePiketMemberInState(prev, activeDay, memberId));
  };

  const handleSaveClassName = (className: string) => {
    setState((prev) => updateClassNameInState(prev, className));
    showToast(`Nama kelas diubah menjadi ${className}.`);
  };

  const handleAddSchoolEvent = (input: {
    title: string;
    date: string;
    category: SchoolEventCategory;
    note?: string;
  }) => {
    setState((prev) => addSchoolEventInState(prev, input));
    showToast(`Agenda "${input.title}" ditambahkan ke Kalender Sekolah.`);
  };

  const handleDeleteSchoolEvent = (eventId: string) => {
    setState((prev) => deleteSchoolEventInState(prev, eventId));
  };

  const handleImportState = (nextState: ScheduleAppState) => {
    setState(nextState);
    showToast('JSON jadwal berhasil diimpor dan diterapkan.');
  };

  const handleApplyAiSchedule = (extracted: AiExtractedSchedule, replaceExisting: boolean) => {
    setState((prev) => {
      const result = applyAiExtractedScheduleToState(prev, extracted, replaceExisting);
      showToast(
        `Jadwal ${result.nextState.className} berhasil diimpor (${result.totalSubjectsAdded} mapel & ${result.totalBagItems} perlengkapan tas).`
      );
      return result.nextState;
    });
  };

  const handleResetDefault = () => {
    setState(createDefaultScheduleState());
    setIsSyncModalOpen(false);
    showToast('Semua jadwal dikosongkan kembali.');
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex flex-col lg:grid lg:grid-cols-[220px_1fr_360px]">
      <MobileHeader
        state={state}
        isEditMode={isEditMode}
        onSelectMode={handleSelectMode}
        onSelectDay={handleSelectDay}
        onToggleEditMode={handleToggleEditMode}
        onOpenAiImportModal={() => setIsAiImportModalOpen(true)}
        onOpenSyncModal={() => setIsSyncModalOpen(true)}
        onOpenCalendarModal={() => setIsCalendarModalOpen(true)}
        onOpenNightReminderModal={() => setIsNightReminderOpen(true)}
      />

      <Sidebar
        state={state}
        isEditMode={isEditMode}
        onSelectMode={handleSelectMode}
        onSelectDay={handleSelectDay}
        onToggleEditMode={handleToggleEditMode}
        onOpenAiImportModal={() => setIsAiImportModalOpen(true)}
        onOpenSyncModal={() => setIsSyncModalOpen(true)}
        onOpenCalendarModal={() => setIsCalendarModalOpen(true)}
        onOpenNightReminderModal={() => setIsNightReminderOpen(true)}
      />

      <ScheduleTimeline
        daySchedule={activeDaySchedule}
        schoolEvents={state.schoolEvents}
        smartMode={smartMode}
        isEditMode={isEditMode}
        bagItems={activeDaySchedule.bagItems}
        toastMessage={toastMessage}
        onDismissToast={() => setToastMessage(null)}
        onCycleSubjectStatus={handleCycleSubjectStatus}
        onSyncEquipmentToBag={handleSyncEquipmentToBag}
        onToggleKasPaid={handleToggleKasPaid}
        onOpenEditAttributes={() => setIsAttributesModalOpen(true)}
        onOpenCalendarModal={() => setIsCalendarModalOpen(true)}
        onOpenAiImportModal={() => setIsAiImportModalOpen(true)}
        onOpenAddSubject={() => setSubjectModalState({ isOpen: true, editingSlot: null })}
        onOpenEditSubject={(slot) => setSubjectModalState({ isOpen: true, editingSlot: slot })}
        onDeleteSubject={handleDeleteSubject}
        onOpenClassEdit={() => setIsClassModalOpen(true)}
      />

      <RightPanel
        daySchedule={activeDaySchedule}
        isEditMode={isEditMode}
        onToggleBagItem={handleToggleBagItem}
        onAddBagItem={handleAddBagItem}
        onRemoveBagItem={handleRemoveBagItem}
        onSetAllBagItems={handleSetAllBagItems}
        onSyncDaySubjectsToBag={handleSyncDaySubjectsToBag}
        onTogglePiketTask={handleTogglePiketTask}
        onAddPiketTask={handleAddPiketTask}
        onRemovePiketTask={handleRemovePiketTask}
        onTogglePiketMember={handleTogglePiketMember}
        onAddPiketMember={handleAddPiketMember}
        onRemovePiketMember={handleRemovePiketMember}
      />

      <EditSubjectModal
        isOpen={subjectModalState.isOpen}
        day={activeDay}
        editingSlot={subjectModalState.editingSlot}
        onClose={() => setSubjectModalState({ isOpen: false, editingSlot: null })}
        onSave={handleSaveSubject}
      />

      <EditClassModal
        isOpen={isClassModalOpen}
        currentClassName={state.className}
        onClose={() => setIsClassModalOpen(false)}
        onSave={handleSaveClassName}
      />

      <EditAttributesModal
        isOpen={isAttributesModalOpen}
        day={activeDay}
        attributes={activeDaySchedule.attributes}
        onClose={() => setIsAttributesModalOpen(false)}
        onSave={handleSaveAttributes}
      />

      <SchoolCalendarModal
        isOpen={isCalendarModalOpen}
        events={state.schoolEvents}
        onClose={() => setIsCalendarModalOpen(false)}
        onAddEvent={handleAddSchoolEvent}
        onDeleteEvent={handleDeleteSchoolEvent}
      />

      <NightReminderModal
        isOpen={isNightReminderOpen}
        state={state}
        onClose={() => setIsNightReminderOpen(false)}
        onToggleNightReminder={() => setState((prev) => toggleNightReminderSetting(prev))}
        onToggleAutoTomorrow={() => setState((prev) => toggleAutoTomorrowSetting(prev))}
        onSwitchToTomorrow={() => handleSelectMode('tomorrow')}
      />

      <SyncJsonModal
        isOpen={isSyncModalOpen}
        state={state}
        onClose={() => setIsSyncModalOpen(false)}
        onImportState={handleImportState}
        onResetDefault={handleResetDefault}
      />

      <AiImportModal
        isOpen={isAiImportModalOpen}
        onClose={() => setIsAiImportModalOpen(false)}
        onApplySchedule={handleApplyAiSchedule}
      />
    </div>
  );
}
