import React, { useState } from 'react';
import { Check, CheckCircle2, Download, FileImage, Info, Printer, RotateCcw } from 'lucide-react';
import { ExportFormat, PhotoProfile } from '../../types/photo';
import { ExportOptions, ExportResult } from './exportService';
import { ApprovalStatus } from '../editor/EditorCanvasPreview';

interface ExportPanelProps {
  profile: PhotoProfile;
  options: ExportOptions;
  onChangeOptions: (updater: (prev: ExportOptions) => ExportOptions) => void;
  estimatedSizeKb: number | null;
  exporting: boolean;
  lastExport: ExportResult | null;
  onExport: () => void;
  approvalStatus: ApprovalStatus;
  onApproveAndExport: () => void;
  onRevertAutoFix: () => void;
}

export const ExportPanel: React.FC<ExportPanelProps> = ({
  profile,
  options,
  onChangeOptions,
  estimatedSizeKb,
  exporting,
  lastExport,
  onExport,
  approvalStatus,
  onApproveAndExport,
  onRevertAutoFix,
}) => {
  const [useSizeLimit, setUseSizeLimit] = useState(
    Boolean(profile.maxFileSizeKb),
  );

  const handleFormatChange = (format: ExportFormat) => {
    onChangeOptions((prev) => ({ ...prev, format }));
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileImage className="h-4 w-4 text-[#1d4ed8]" />
          <h2 className="text-sm font-bold text-slate-900">Dışa Aktarma & İndirme</h2>
        </div>
        {estimatedSizeKb !== null && options.layout === 'single' && (
          <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            Tahmini: ~{estimatedSizeKb} KB
          </span>
        )}
      </div>

      {/* Çıktı Düzeni */}
      <div className="space-y-3">
        <div>
          <span className="text-xs font-semibold text-slate-700">Çıktı Türü</span>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onChangeOptions((p) => ({ ...p, layout: 'single' }))}
              className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                options.layout === 'single'
                  ? 'border-[#1d4ed8] bg-blue-50 text-[#0f294a]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <FileImage className="mb-1 h-4 w-4" />
              <span>Tek Fotoğraf</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeOptions((p) => ({ ...p, layout: 'sheet4' }))}
              className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                options.layout === 'sheet4'
                  ? 'border-[#1d4ed8] bg-blue-50 text-[#0f294a]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Printer className="mb-1 h-4 w-4" />
              <span>4’lü Baskı</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeOptions((p) => ({ ...p, layout: 'sheet6' }))}
              className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                options.layout === 'sheet6'
                  ? 'border-[#1d4ed8] bg-blue-50 text-[#0f294a]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Printer className="mb-1 h-4 w-4" />
              <span>6’lı Baskı</span>
            </button>
          </div>
        </div>

        {/* Format Seçimi */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleFormatChange('image/jpeg')}
            className={`h-10 rounded-xl border text-xs font-bold transition ${
              options.format === 'image/jpeg'
                ? 'border-[#0f294a] bg-[#0f294a] text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            JPEG (.jpg)
          </button>
          <button
            type="button"
            onClick={() => handleFormatChange('image/png')}
            className={`h-10 rounded-xl border text-xs font-bold transition ${
              options.format === 'image/png'
                ? 'border-[#0f294a] bg-[#0f294a] text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            PNG (.png)
          </button>
        </div>

        {profile.id === 'us-visa' && options.format === 'image/png' && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
            ABD DS-160 çevrimiçi vize sistemi yalnızca JPEG formatını kabul eder.
          </p>
        )}

        {/* JPEG Kalite ve Dosya Boyutu Düşürme */}
        {options.format === 'image/jpeg' && (
          <div className="space-y-2.5 rounded-xl border border-slate-100 bg-slate-50 p-3">
            <div>
              <div className="mb-1 flex justify-between text-xs font-medium text-slate-700">
                <span>JPEG Kalitesi</span>
                <span className="font-bold">%{Math.round(options.jpegQuality * 100)}</span>
              </div>
              <input
                type="range"
                min={0.45}
                max={1}
                step={0.05}
                value={options.jpegQuality}
                onChange={(e) =>
                  onChangeOptions((prev) => ({
                    ...prev,
                    jpegQuality: Number(e.target.value),
                  }))
                }
                className="studio-range w-full"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={useSizeLimit}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setUseSizeLimit(checked);
                    onChangeOptions((prev) => ({
                      ...prev,
                      targetMaxKb: checked
                        ? profile.maxFileSizeKb ?? 500
                        : null,
                    }));
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-[#0f294a]"
                />
                <span>Dosya boyutunu sınırla (KB)</span>
              </label>

              {useSizeLimit && (
                <input
                  type="number"
                  min={50}
                  max={5000}
                  value={options.targetMaxKb ?? profile.maxFileSizeKb ?? 500}
                  onChange={(e) =>
                    onChangeOptions((prev) => ({
                      ...prev,
                      targetMaxKb: Math.max(40, Number(e.target.value) || 240),
                    }))
                  }
                  className="h-8 w-20 rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-900"
                />
              )}
            </div>
          </div>
        )}

        <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-600">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1d4ed8]" />
          <span>
            Çıktı dosyasına <strong>{profile.dpi} DPI</strong> metadata yazılır. DPI
            metadata bilgisi baskı yazılımları içindir; görüntü piksel çözünürlüğünü
            yapay olarak artırmaz ({profile.targetWidthPx}×{profile.targetHeightPx} px).
          </span>
        </div>

        {approvalStatus === 'pending' ? (
          <div className="space-y-2 rounded-2xl border border-blue-200 bg-blue-50 p-3">
            <p className="text-xs font-semibold text-[#0f294a]">
              Otomatik düzeltme önizlemesini onaylayıp kaydetmek istiyor musunuz?
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={onApproveAndExport}
                disabled={exporting}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0f294a] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#163a68] disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                <span>{exporting ? 'Hazırlanıyor...' : 'Onayla ve Kaydet'}</span>
              </button>
              <button
                type="button"
                onClick={onRevertAutoFix}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Düzeltmeyi Geri Al</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onExport}
            disabled={exporting}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#0f294a] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#163a68] disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>
              {exporting
                ? 'Hazırlanıyor...'
                : options.layout === 'single'
                  ? 'Onayla ve Fotoğrafı Kaydet'
                  : `${options.layout === 'sheet4' ? '4’lü' : '6’lı'} Baskı Sayfasını İndir`}
            </span>
          </button>
        )}

        {lastExport && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <div className="flex items-center gap-1.5 font-bold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>İndirme tamamlandı</span>
            </div>
            <p className="mt-1">
              {lastExport.paperDescription} • {lastExport.widthPx}×{lastExport.heightPx} px •{' '}
              {lastExport.dpi} DPI • {lastExport.sizeKb} KB
            </p>
            {!lastExport.reachedTargetSize && (
              <p className="mt-1 text-amber-800">
                Not: Görüntü kalitesini korumak için dosya boyutu hedef sınırın biraz
                üzerinde kaldı ({lastExport.sizeKb} KB).
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
