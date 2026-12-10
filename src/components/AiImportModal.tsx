import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ChangeEvent, type DragEvent } from 'react';
import { DAY_ORDER } from '../data/defaultSchedule';
import type { DayName } from '../types/schedule';
import {
  matchClassInput,
  normalizeAiAnalysis,
  normalizeAiExtractedSchedule,
  normalizeDayName,
  type AiAnalysisResult,
  type AiExtractedSchedule,
} from '../utils/aiScheduleParser';

interface AiImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplySchedule: (extracted: AiExtractedSchedule, replaceExisting: boolean) => void;
}

type ImportStep = 'upload' | 'select_class' | 'preview';

interface SelectedFilePayload {
  name: string;
  mimeType: string;
  sizeLabel: string;
  base64Data: string;
  previewUrl: string | null;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function AiImportModal({ isOpen, onClose, onApplySchedule }: AiImportModalProps) {
  const [step, setStep] = useState<ImportStep>('upload');
  const [filePayload, setFilePayload] = useState<SelectedFilePayload | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<AiAnalysisResult | null>(null);
  const [classInput, setClassInput] = useState('');
  const [showLegends, setShowLegends] = useState(false);

  const [extracted, setExtracted] = useState<AiExtractedSchedule | null>(null);
  const [previewDay, setPreviewDay] = useState<DayName>('Senin');
  const [replaceExisting, setReplaceExisting] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);
  }, [isOpen]);

  const classMatch = useMemo(() => {
    return matchClassInput(classInput, analysis?.detectedClasses ?? []);
  }, [classInput, analysis]);

  const populatedPreviewDays = useMemo(() => {
    if (!extracted) return [];
    const daySet = new Set<DayName>();
    for (const d of extracted.days) {
      const n = normalizeDayName(d.day);
      if (n && d.subjects.length > 0) daySet.add(n);
    }
    return DAY_ORDER.filter((d) => daySet.has(d));
  }, [extracted]);

  if (!isOpen) return null;

  const resetAll = () => {
    setStep('upload');
    setFilePayload(null);
    setAnalysis(null);
    setClassInput('');
    setExtracted(null);
    setErrorMessage(null);
    setIsLoading(false);
  };

  const handleSelectBrowserFile = async (file: File) => {
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    const mime = file.type.toLowerCase();
    if (!allowed.includes(mime)) {
      setErrorMessage('Format file harus PNG, JPG, WEBP, atau PDF jadwal sekolah.');
      return;
    }
    if (file.size > 18 * 1024 * 1024) {
      setErrorMessage('Ukuran file maksimal 18 MB agar dapat diproses dengan cepat.');
      return;
    }

    setErrorMessage(null);
    const buffer = await file.arrayBuffer();
    const base64Data = arrayBufferToBase64(buffer);
    const isImage = mime.startsWith('image/');
    const previewUrl = isImage ? `data:${mime};base64,${base64Data}` : null;

    setFilePayload({
      name: file.name,
      mimeType: mime,
      sizeLabel: formatFileSize(file.size),
      base64Data,
      previewUrl,
    });
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleSelectBrowserFile(file);
    }
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleSelectBrowserFile(file);
    }
  };

  const handleLoadSamplePdf = async () => {
    setErrorMessage(null);
    setIsLoading(true);
    setLoadingMessage('Memuat contoh PDF jadwal sekolah...');
    try {
      const response = await fetch('/assets/aistudio/JADWAL_GANJIL_2026-2027_f2356730.pdf');
      if (!response.ok) {
        throw new Error('File contoh tidak ditemukan.');
      }
      const buffer = await response.arrayBuffer();
      const base64Data = arrayBufferToBase64(buffer);
      setFilePayload({
        name: 'JADWAL_GANJIL_2026-2027.pdf',
        mimeType: 'application/pdf',
        sizeLabel: formatFileSize(buffer.byteLength),
        base64Data,
        previewUrl: null,
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal memuat file contoh PDF.');
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  const handleRunStep1Analyze = async () => {
    if (!filePayload) {
      setErrorMessage('Pilih foto atau file PDF jadwal sekolah terlebih dahulu.');
      return;
    }
    setErrorMessage(null);
    setIsLoading(true);
    setLoadingMessage('Langkah 1/2: AI sedang mendeteksi daftar kelas, kode mapel & guru...');

    try {
      const res = await fetch('/api/ai/analyze-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mimeType: filePayload.mimeType,
          base64Data: filePayload.base64Data,
        }),
      });
      const json = (await res.json()) as Record<string, unknown>;
      if (!res.ok) {
        throw new Error(
          typeof json.error === 'string'
            ? json.error
            : 'Gagal menganalisis file jadwal di server.'
        );
      }

      const normalized = normalizeAiAnalysis(json);
      setAnalysis(normalized);
      if (normalized.detectedClasses.length > 0 && !classInput) {
        setClassInput(normalized.detectedClasses[0]);
      }
      setStep('select_class');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menganalisis jadwal.'
      );
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  const handleRunStep2Extract = async () => {
    if (!filePayload) return;
    const chosenClass = classMatch.matchedClass || classInput.trim();
    if (!chosenClass) {
      setErrorMessage('Pilih atau ketik kelasmu terlebih dahulu (misal: IX-A atau 9A).');
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);
    setLoadingMessage(`Langkah 2/2: Mengekstrak jadwal kelas ${chosenClass} & perlengkapan tas...`);

    try {
      const res = await fetch('/api/ai/extract-class-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mimeType: filePayload.mimeType,
          base64Data: filePayload.base64Data,
          selectedClass: chosenClass,
          detectedClasses: analysis?.detectedClasses ?? [],
          subjectLegend: analysis?.subjectLegend ?? [],
          teacherLegend: analysis?.teacherLegend ?? [],
          periodTimeHeaders: analysis?.periodTimeHeaders ?? [],
        }),
      });
      const json = (await res.json()) as Record<string, unknown>;
      if (!res.ok) {
        throw new Error(
          typeof json.error === 'string'
            ? json.error
            : 'Gagal mengekstrak jadwal kelas dari dokumen.'
        );
      }

      const normalized = normalizeAiExtractedSchedule(json, chosenClass);
      const firstWithSubjects = normalized.days.find((d) => d.subjects.length > 0);
      const firstDay = firstWithSubjects ? normalizeDayName(firstWithSubjects.day) : 'Senin';
      setExtracted(normalized);
      setPreviewDay(firstDay ?? 'Senin');
      setStep('preview');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat mengekstrak jadwal kelas.'
      );
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  const handleApplyFinal = () => {
    if (!extracted) return;
    onApplySchedule(extracted, replaceExisting);
    resetAll();
    onClose();
  };

  const activePreviewDayData = extracted?.days.find(
    (d) => normalizeDayName(d.day) === previewDay
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-import-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80"
    >
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-[#18181B] border border-[#27272A] rounded-xl p-4 sm:p-6 flex flex-col gap-5 shadow-2xl">
        {/* Header */}
        <header className="flex items-start justify-between gap-3 border-b border-[#27272A] pb-3.5">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#1E1B4B] border border-[#6366F1]/50 flex items-center justify-center text-[#6366F1] shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="ai-import-title" className="font-title text-[17px] sm:text-[18px] font-semibold text-[#FAFAFA]">
                Import Jadwal AI
              </h2>
              <p className="text-[12px] text-[#A1A1AA]">
                Unggah foto atau PDF jadwal sekolah — AI mendeteksi kelas dan mengisi jadwal Senin–Sabtu otomatis.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal Import Jadwal AI"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#222226] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Step Indicator */}
        <div className="grid grid-cols-3 gap-2 text-[12px]">
          <div
            className={`px-3 py-2 rounded-lg border font-semibold flex items-center gap-1.5 ${
              step === 'upload'
                ? 'bg-[#1E1B4B] border-[#6366F1]/70 text-[#E1E0FF]'
                : 'bg-[#003824]/40 border-[#10B981]/40 text-[#6FFBBE]'
            }`}
          >
            <span className="tabular-nums">1.</span>
            <span className="truncate">Unggah File</span>
          </div>
          <div
            className={`px-3 py-2 rounded-lg border font-semibold flex items-center gap-1.5 ${
              step === 'select_class'
                ? 'bg-[#1E1B4B] border-[#6366F1]/70 text-[#E1E0FF]'
                : step === 'preview'
                  ? 'bg-[#003824]/40 border-[#10B981]/40 text-[#6FFBBE]'
                  : 'bg-[#09090B] border-[#27272A] text-[#A1A1AA]'
            }`}
          >
            <span className="tabular-nums">2.</span>
            <span className="truncate">Pilih Kelas</span>
          </div>
          <div
            className={`px-3 py-2 rounded-lg border font-semibold flex items-center gap-1.5 ${
              step === 'preview'
                ? 'bg-[#1E1B4B] border-[#6366F1]/70 text-[#E1E0FF]'
                : 'bg-[#09090B] border-[#27272A] text-[#A1A1AA]'
            }`}
          >
            <span className="tabular-nums">3.</span>
            <span className="truncate">Terapkan</span>
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-[#DE3730]/15 border border-[#DE3730]/50 text-[#FCA5A5] flex items-start gap-2.5 text-[13px]"
          >
            <AlertCircle className="w-4 h-4 text-[#DE3730] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Loading Overlay Banner */}
        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="p-4 rounded-xl bg-[#1E1B4B]/60 border border-[#6366F1]/50 flex items-center gap-3 text-[#E1E0FF]"
          >
            <Loader2 className="w-5 h-5 animate-spin text-[#6366F1] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold">{loadingMessage}</p>
              <p className="text-[11px] text-[#A1A1AA]">
                Proses analisis tabel jadwal sekolah biasanya memerlukan beberapa detik.
              </p>
            </div>
          </div>
        )}

        {/* STEP 1: UPLOAD FILE */}
        {step === 'upload' && (
          <div className="flex flex-col gap-4">
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center gap-3 transition-colors cursor-pointer ${
                isDragging
                  ? 'border-[#6366F1] bg-[#1E1B4B]/40'
                  : 'border-[#3F3F46] bg-[#09090B]/80 hover:border-[#6366F1]/70'
              }`}
            >
              <div className="w-11 h-11 rounded-full bg-[#222226] border border-[#27272A] flex items-center justify-center text-[#6366F1]">
                <Upload className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[14px] font-semibold text-[#FAFAFA]">
                  Pilih atau seret foto / PDF jadwal kelas di sini
                </span>
                <span className="text-[12px] text-[#A1A1AA]">
                  Mendukung PDF, PNG, JPG, dan WEBP (jadwal tabel sekolah multi-kelas)
                </span>
              </div>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                onChange={handleFileInputChange}
                className="sr-only"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={handleLoadSamplePdf}
                className="inline-flex items-center gap-2 min-h-[40px] px-3 py-2 rounded-lg bg-[#222226] border border-[#27272A] text-[#E1E0FF] hover:border-[#6366F1]/60 text-[12px] font-semibold cursor-pointer disabled:opacity-50"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#6366F1]" aria-hidden="true" />
                <span>Gunakan Contoh PDF Jadwal Sekolah</span>
              </button>
            </div>

            {filePayload && (
              <div className="p-3.5 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {filePayload.previewUrl ? (
                    <img
                      src={filePayload.previewUrl}
                      alt={filePayload.name}
                      className="w-12 h-12 rounded-lg object-cover border border-[#27272A] shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-lg bg-[#1E1B4B] border border-[#6366F1]/40 flex items-center justify-center text-[#E1E0FF] shrink-0">
                      {filePayload.mimeType === 'application/pdf' ? (
                        <FileText className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <ImageIcon className="w-5 h-5" aria-hidden="true" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#FAFAFA] truncate">
                      {filePayload.name}
                    </p>
                    <p className="text-[11px] text-[#A1A1AA] tabular-nums">
                      {filePayload.mimeType === 'application/pdf' ? 'PDF Dokumen' : 'Foto Jadwal'} ·{' '}
                      {filePayload.sizeLabel}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setFilePayload(null)}
                  aria-label="Hapus file terpilih"
                  className="p-2 rounded-lg text-[#A1A1AA] hover:text-[#DE3730] hover:bg-[#222226] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#27272A]">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-[#222226] border border-[#27272A] text-[#FAFAFA] text-[13px] font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!filePayload || isLoading}
                onClick={handleRunStep1Analyze}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-[#4F46E5] text-white hover:bg-[#4338CA] text-[13px] font-semibold cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Analisis Jadwal Sekolah</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: DETECTED CLASSES & QUESTION */}
        {step === 'select_class' && analysis && (
          <div className="flex flex-col gap-4">
            <div className="p-4 rounded-xl bg-[#003824]/30 border border-[#10B981]/40 flex flex-col gap-1.5">
              <div className="flex items-center gap-2 text-[#6FFBBE]">
                <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" aria-hidden="true" />
                <span className="font-title text-[15px] font-semibold">
                  Jadwal sekolah terdeteksi! Kamu kelas berapa?
                </span>
              </div>
              <p className="text-[12px] text-[#FAFAFA]/85">
                {analysis.schoolTitle} · {analysis.analysisNotes}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-[#A1A1AA] tabular-nums">
                <span>{analysis.detectedClasses.length} Kelas Terdeteksi</span>
                <span aria-hidden="true">·</span>
                <span>{analysis.subjectLegend.length} Kode Mapel</span>
                <span aria-hidden="true">·</span>
                <span>{analysis.teacherLegend.length} Kode Guru</span>
                {(analysis.subjectLegend.length > 0 || analysis.teacherLegend.length > 0) && (
                  <button
                    type="button"
                    onClick={() => setShowLegends((v) => !v)}
                    className="text-[#E1E0FF] underline cursor-pointer ml-auto"
                  >
                    {showLegends ? 'Sembunyikan Legenda' : 'Lihat Legenda Kode'}
                  </button>
                )}
              </div>
            </div>

            {showLegends && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#09090B] border border-[#27272A] max-h-48 overflow-y-auto text-[12px]">
                <div>
                  <p className="font-semibold text-[#E1E0FF] mb-1.5">Kode Mata Pelajaran</p>
                  <ul className="space-y-1 text-[#A1A1AA]">
                    {analysis.subjectLegend.map((item) => (
                      <li key={item.code}>
                        <span className="font-mono text-[#FAFAFA]">{item.code}</span> · {item.name}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-[#E1E0FF] mb-1.5">Kode Guru</p>
                  <ul className="space-y-1 text-[#A1A1AA]">
                    {analysis.teacherLegend.map((item) => (
                      <li key={item.code}>
                        <span className="font-mono text-[#FAFAFA]">{item.code}</span> · {item.name}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Quick Class Selection Buttons */}
            {analysis.detectedClasses.length > 0 && (
              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-semibold text-[#A1A1AA]">
                  Pilih cepat kelas yang terdeteksi:
                </span>
                <div className="flex flex-wrap gap-2">
                  {analysis.detectedClasses.map((cls) => {
                    const isMatched =
                      classMatch.matchedClass.toLowerCase() === cls.toLowerCase();
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => setClassInput(cls)}
                        className={`min-h-[40px] px-3.5 py-2 rounded-lg border text-[13px] font-semibold transition-colors cursor-pointer ${
                          isMatched
                            ? 'bg-[#4F46E5] border-[#6366F1] text-white'
                            : 'bg-[#09090B] border-[#27272A] text-[#FAFAFA] hover:border-[#6366F1]/60'
                        }`}
                      >
                        {cls}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Flexible Class Input Field */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ai-class-input" className="text-[13px] font-semibold text-[#FAFAFA]">
                Atau ketik nama kelasmu (contoh: 9A atau IX-A)
              </label>
              <input
                id="ai-class-input"
                type="text"
                value={classInput}
                onChange={(e) => setClassInput(e.target.value)}
                placeholder="Misal: 9A, IX-A, VIII-B..."
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[14px] text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#6366F1]"
              />
              {classMatch.matchedClass && (
                <p className="text-[12px] text-[#6FFBBE]">
                  {classMatch.isExactDetected
                    ? `Cocok dengan kelas di dokumen: ${classMatch.matchedClass}`
                    : `Kelas yang akan diekstrak: ${classMatch.matchedClass}`}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#27272A]">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => setStep('upload')}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg bg-[#222226] border border-[#27272A] text-[#FAFAFA] text-[13px] font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Ganti File</span>
              </button>

              <button
                type="button"
                disabled={!classMatch.matchedClass || isLoading}
                onClick={handleRunStep2Extract}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-[#4F46E5] text-white hover:bg-[#4338CA] text-[13px] font-semibold cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Ekstrak Jadwal {classMatch.matchedClass || 'Kelas'}</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: PREVIEW & APPLY */}
        {step === 'preview' && extracted && (
          <div className="flex flex-col gap-4">
            <div className="p-3.5 rounded-xl bg-[#003824]/30 border border-[#10B981]/40 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-title text-[15px] font-semibold text-[#6FFBBE]">
                  Jadwal Kelas {extracted.className} Siap Diterapkan
                </p>
                <p className="text-[12px] text-[#FAFAFA]/85 tabular-nums">
                  {extracted.days.reduce((acc, d) => acc + d.subjects.length, 0)} mata pelajaran berhasil diekstrak beserta perlengkapan tas otomatis.
                </p>
              </div>
            </div>

            {/* Day Preview Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(populatedPreviewDays.length > 0 ? populatedPreviewDays : DAY_ORDER).map((day) => {
                const count =
                  extracted.days.find((d) => normalizeDayName(d.day) === day)?.subjects.length ?? 0;
                const active = previewDay === day;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setPreviewDay(day)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-full border text-[12px] font-semibold whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#4F46E5] border-[#6366F1] text-white'
                        : 'bg-[#09090B] border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA]'
                    }`}
                  >
                    {day} ({count})
                  </button>
                );
              })}
            </div>

            {/* Subject Preview List */}
            <div className="max-h-64 overflow-y-auto flex flex-col gap-2 pr-1">
              {!activePreviewDayData || activePreviewDayData.subjects.length === 0 ? (
                <p className="text-[13px] text-[#A1A1AA] py-4 text-center border border-dashed border-[#27272A] rounded-lg">
                  Tidak ada jadwal mata pelajaran untuk hari {previewDay}.
                </p>
              ) : (
                activePreviewDayData.subjects.map((slot, idx) => (
                  <div
                    key={`${slot.startTime}-${slot.subject}-${idx}`}
                    className="p-3 rounded-lg bg-[#09090B] border border-[#27272A] flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#A1A1AA] tabular-nums">
                      <span>
                        {slot.startTime} - {slot.endTime}
                      </span>
                      <span className="truncate">{slot.room}</span>
                    </div>
                    <p className="text-[14px] font-semibold text-[#FAFAFA]">{slot.subject}</p>
                    {slot.equipment.length > 0 && (
                      <p className="text-[11px] text-[#6FFBBE]">
                        Tas: {slot.equipment.join(', ')}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            <label className="flex items-center gap-2.5 text-[13px] text-[#FAFAFA] cursor-pointer">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                className="w-4 h-4 accent-[#4F46E5] rounded-sm cursor-pointer"
              />
              <span>Ganti jadwal lama agar bersih sesuai hasil ekstraksi AI ini</span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#27272A]">
              <button
                type="button"
                onClick={() => setStep('select_class')}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg bg-[#222226] border border-[#27272A] text-[#FAFAFA] text-[13px] font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Pilih Kelas Lain</span>
              </button>

              <button
                type="button"
                onClick={handleApplyFinal}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-[#10B981] text-[#002113] hover:bg-[#34D399] text-[13px] font-bold cursor-pointer"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Simpan ke JadwalKu</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
