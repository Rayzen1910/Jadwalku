import { Check, Copy, Download, Link2, RotateCcw, Upload, X } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import type { ScheduleAppState } from '../types/schedule';
import { encodeSharePayload, exportScheduleJson, validateAndParseImportJson } from '../utils/scheduleLogic';

interface SyncJsonModalProps {
  isOpen: boolean;
  state: ScheduleAppState;
  onClose: () => void;
  onImportState: (nextState: ScheduleAppState) => void;
  onResetDefault: () => void;
}

export function SyncJsonModal({
  isOpen,
  state,
  onClose,
  onImportState,
  onResetDefault,
}: SyncJsonModalProps) {
  const [activeTab, setActiveTab] = useState<'export' | 'import'>('export');
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const jsonOutput = exportScheduleJson(state);

  useEffect(() => {
    if (isOpen) {
      setCopied(false);
      setLinkCopied(false);
      setImportError(null);
      setActiveTab('export');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(jsonOutput);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
    }
  };

  const handleCopyShareLink = async () => {
    const payload = encodeSharePayload(state);
    const shareUrl = `${window.location.origin}${window.location.pathname}?jadwal=${payload}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2500);
    } catch {
      setLinkCopied(true);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([jsonOutput], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeSlug = state.className.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.href = url;
    link.download = `jadwalku-${safeSlug || 'export'}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportText(reader.result);
        setImportError(null);
      }
    };
    reader.readAsText(file);
  };

  const handleImportSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = validateAndParseImportJson(importText);
    if (!result.ok) {
      setImportError(result.error);
      return;
    }
    onImportState(result.data);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-json-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl bg-[#18181B] border border-[#27272A] rounded-xl p-6 flex flex-col gap-5 shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-[#27272A] pb-3">
          <div>
            <h2 id="sync-json-title" className="font-title text-[18px] font-semibold text-[#FAFAFA]">
              Bagikan Jadwal &amp; Export JSON
            </h2>
            <p className="text-[12px] text-[#A1A1AA]">
              Bagikan tautan jadwal ke teman sekelas, ekspor JSON untuk HP, atau impor file jadwal.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal Sync JSON"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#222226] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Tab Switcher */}
        <div role="tablist" className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#09090B] border border-[#27272A]">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'export'}
            onClick={() => setActiveTab('export')}
            className={`py-1.5 px-3 rounded-md text-[13px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'export'
                ? 'bg-[#4F46E5] text-white'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            Export &amp; Bagikan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'import'}
            onClick={() => setActiveTab('import')}
            className={`py-1.5 px-3 rounded-md text-[13px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'import'
                ? 'bg-[#4F46E5] text-white'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            Import JSON
          </button>
        </div>

        {activeTab === 'export' ? (
          <div className="flex flex-col gap-4">
            <pre className="max-h-60 overflow-auto p-3.5 rounded-lg bg-[#09090B] border border-[#27272A] font-mono text-[12px] leading-[18px] text-[#E1E0FF] tabular-nums whitespace-pre-wrap break-words">
              {jsonOutput}
            </pre>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onResetDefault}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#222226] border border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] text-[13px] font-medium cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Default</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E1B4B] border border-[#6366F1]/60 text-[#E1E0FF] hover:bg-[#4F46E5] hover:text-white text-[13px] font-semibold cursor-pointer"
                >
                  {linkCopied ? (
                    <>
                      <Check className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
                      <span>Link Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-4 h-4" aria-hidden="true" />
                      <span>Salin Link Sekelas</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#222226] border border-[#27272A] text-[#FAFAFA] hover:border-[#3F3F46] text-[13px] font-semibold cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
                      <span>Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      <span>Salin JSON</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4F46E5] text-white hover:bg-[#4338CA] text-[13px] font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Unduh .json</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleImportSubmit} className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="json-import-input" className="text-[13px] font-medium text-[#FAFAFA]">
                Tempel JSON atau pilih file
              </label>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#222226] border border-[#27272A] text-[12px] font-semibold text-[#FAFAFA] hover:border-[#3F3F46] cursor-pointer">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pilih File .json</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <textarea
              id="json-import-input"
              rows={8}
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                if (importError) setImportError(null);
              }}
              placeholder='Tempel data JSON JadwalKu di sini...'
              className="w-full p-3 rounded-lg bg-[#09090B] border border-[#27272A] font-mono text-[12px] text-[#FAFAFA] focus:outline-none focus:border-[#6366F1]"
            />

            {importError && (
              <p role="alert" className="text-[13px] text-[#DE3730]">
                {importError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#222226] border border-[#27272A] text-[#FAFAFA] text-[13px] font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#4F46E5] text-white hover:bg-[#4338CA] text-[13px] font-semibold cursor-pointer"
              >
                Terapkan JSON
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
