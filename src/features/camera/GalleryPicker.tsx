import React, { useRef, useState } from 'react';
import { AlertCircle, Check, ImagePlus, RefreshCw, Upload } from 'lucide-react';
import { SourceImageData } from '../../types/photo';
import { prepareSourceImageFromFile } from '../../utils/imageUtils';

interface GalleryPickerProps {
  onConfirm: (image: SourceImageData) => void;
  onClose: () => void;
}

export const GalleryPicker: React.FC<GalleryPickerProps> = ({ onConfirm, onClose }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedSource, setSelectedSource] = useState<SourceImageData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const prepared = await prepareSourceImageFromFile(file, 'gallery');
      setSelectedSource(prepared);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Fotoğraf yüklenirken bir hata oluştu.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void handleFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Galeriden Fotoğraf Seç</h2>
            <p className="text-xs sm:text-sm text-slate-600">
              JPG, JPEG, PNG ve WebP formatları desteklenir.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Kapat
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {!selectedSource ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition ${
              isDragging
                ? 'border-[#1d4ed8] bg-blue-50/70'
                : 'border-slate-300 bg-slate-50/80 hover:border-blue-400 hover:bg-blue-50/40'
            }`}
          >
            {loading ? (
              <>
                <RefreshCw className="mb-3 h-8 w-8 animate-spin text-[#1d4ed8]" />
                <p className="text-sm font-semibold text-slate-800">
                  Fotoğraf güvenli şekilde hazırlanıyor...
                </p>
              </>
            ) : (
              <>
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-[#0f294a]">
                  <Upload className="h-7 w-7" />
                </div>
                <p className="text-base font-semibold text-slate-900">
                  Fotoğraf Seçmek İçin Dokunun
                </p>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  veya dosyayı buraya sürükleyip bırakın (JPG, PNG, WebP)
                </p>
                <p className="mt-3 text-xs text-slate-500">
                  Yüksek çözünürlüklü fotoğraflar cihaz belleğini korumak için kontrollü işlenir.
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative mx-auto aspect-[3/4] max-h-[50vh] w-full max-w-xs overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
              <img
                src={selectedSource.dataUrl}
                alt="Seçilen fotoğraf önizlemesi"
                className="h-full w-full object-contain"
              />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-slate-800">
                  {selectedSource.fileName}
                </span>
                <span className="shrink-0 font-medium text-slate-700">
                  Orijinal: {selectedSource.originalWidth} × {selectedSource.originalHeight} px
                </span>
              </div>
              {(selectedSource.originalWidth !== selectedSource.workingWidth ||
                selectedSource.originalHeight !== selectedSource.workingHeight) && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Hızlı işlem için {selectedSource.workingWidth} × {selectedSource.workingHeight} px çalışma kopyası oluşturuldu; orijinal fotoğrafınız cihazınızda korunur.
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedSource(null);
                  fileInputRef.current?.click();
                }}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <ImagePlus className="h-4 w-4" />
                Başka Seç
              </button>
              <button
                type="button"
                onClick={() => onConfirm(selectedSource)}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#0f294a] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#163a68]"
              >
                <Check className="h-4 w-4" />
                Düzenlemeye Geç
              </button>
            </div>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          onChange={handleInputChange}
          className="hidden"
        />
      </div>
    </div>
  );
};
