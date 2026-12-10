import { X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

interface EditClassModalProps {
  isOpen: boolean;
  currentClassName: string;
  onClose: () => void;
  onSave: (className: string) => void;
}

export function EditClassModal({
  isOpen,
  currentClassName,
  onClose,
  onSave,
}: EditClassModalProps) {
  const [value, setValue] = useState(currentClassName);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setValue(currentClassName);
      setError(null);
    }
  }, [isOpen, currentClassName]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim()) {
      setError('Nama kelas wajib diisi.');
      return;
    }
    onSave(value.trim());
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-class-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm bg-[#18181B] border border-[#27272A] rounded-xl p-6 flex flex-col gap-4 shadow-2xl">
        <header className="flex items-center justify-between border-b border-[#27272A] pb-3">
          <h2 id="edit-class-title" className="font-title text-[18px] font-semibold text-[#FAFAFA]">
            Ubah Identitas Kelas
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal ubah kelas"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#222226] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="class-name-input" className="text-[13px] font-medium text-[#FAFAFA]">
              Nama Kelas
            </label>
            <input
              id="class-name-input"
              type="text"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Contoh: Kelas XI-IPA 2"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[14px] text-[#FAFAFA] focus:outline-none focus:border-[#6366F1]"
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
