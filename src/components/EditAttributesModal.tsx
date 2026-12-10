import { X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { DailyAttributes, DayName } from '../types/schedule';

interface EditAttributesModalProps {
  isOpen: boolean;
  day: DayName;
  attributes: DailyAttributes;
  onClose: () => void;
  onSave: (updates: Partial<DailyAttributes>) => void;
}

export function EditAttributesModal({
  isOpen,
  day,
  attributes,
  onClose,
  onSave,
}: EditAttributesModalProps) {
  const [uniform, setUniform] = useState(attributes.uniform);
  const [kasAmount, setKasAmount] = useState(String(attributes.kasAmount));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setUniform(attributes.uniform);
      setKasAmount(String(attributes.kasAmount));
      setError(null);
    }
  }, [isOpen, attributes]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!uniform.trim()) {
      setError('Nama seragam wajib diisi.');
      return;
    }
    const parsedKas = Number(kasAmount);
    if (Number.isNaN(parsedKas) || parsedKas < 0) {
      setError('Nominal uang kas tidak valid.');
      return;
    }
    onSave({
      uniform: uniform.trim(),
      kasAmount: Math.round(parsedKas),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-attr-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm bg-[#18181B] border border-[#27272A] rounded-xl p-6 flex flex-col gap-4 shadow-2xl">
        <header className="flex items-center justify-between border-b border-[#27272A] pb-3">
          <h2 id="edit-attr-title" className="font-title text-[18px] font-semibold text-[#FAFAFA]">
            Atribut Harian ({day})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal atribut harian"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#222226] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="uniform-input" className="text-[13px] font-medium text-[#FAFAFA]">
              Seragam Hari {day}
            </label>
            <input
              id="uniform-input"
              type="text"
              value={uniform}
              onChange={(e) => {
                setUniform(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Contoh: Batik Sekolah / Putih Abu"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[14px] text-[#FAFAFA] focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="kas-input" className="text-[13px] font-medium text-[#FAFAFA]">
              Uang Kas (Rp) — isi 0 jika tidak ada
            </label>
            <input
              id="kas-input"
              type="number"
              min={0}
              step={500}
              value={kasAmount}
              onChange={(e) => {
                setKasAmount(e.target.value);
                if (error) setError(null);
              }}
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[14px] text-[#FAFAFA] tabular-nums focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          {error && (
            <p role="alert" className="text-[13px] text-[#DE3730]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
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
              Simpan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
