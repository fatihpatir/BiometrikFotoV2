import React, { useState } from 'react';
import {
  Eraser,
  Paintbrush,
  RotateCcw,
  RotateCw,
  Sliders,
  Sparkles,
  SunMedium,
  Wand2,
} from 'lucide-react';
import {
  EditorAdjustments,
  EditorTransform,
  FaceDetectionResult,
  RetouchBrushMode,
  SegmentationResult,
} from '../../types/photo';

interface EditorControlsProps {
  transform: EditorTransform;
  adjustments: EditorAdjustments;
  faceDetection: FaceDetectionResult;
  segmentation: SegmentationResult | null;
  onChangeTransform: (updater: (prev: EditorTransform) => EditorTransform) => void;
  onChangeAdjustments: (updater: (prev: EditorAdjustments) => EditorAdjustments) => void;
  onAutoFrame: () => void;
  onAutoEnhance: () => void;
  onResetAll: () => void;
  brushMode: RetouchBrushMode;
  onChangeBrushMode: (mode: RetouchBrushMode) => void;
  brushSizePx: number;
  onChangeBrushSizePx: (size: number) => void;
  hasRetouchStrokes: boolean;
  onClearRetouch: () => void;
}

export const EditorControls: React.FC<EditorControlsProps> = ({
  transform,
  adjustments,
  faceDetection,
  segmentation,
  onChangeTransform,
  onChangeAdjustments,
  onAutoFrame,
  onAutoEnhance,
  onResetAll,
  brushMode,
  onChangeBrushMode,
  brushSizePx,
  onChangeBrushSizePx,
  hasRetouchStrokes,
  onClearRetouch,
}) => {
  const [activeTab, setActiveTab] = useState<'framing' | 'background' | 'tone'>('framing');

  const segAvailable = segmentation?.source === 'mediapipe';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3.5">
      {/* Tek Tık Biyometrik Otomatik Düzelt */}
      <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-r from-slate-50 to-blue-50/70 p-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-[#0f294a]">
              Otomatik Düzelt (Biyometrik Uyumlu)
            </p>
            <p className="text-[11px] text-slate-600">
              Yüz ışığını, renk sıcaklığını, saç kenarını ve kadrajı yüzünüzü değiştirmeden dengeler.
            </p>
          </div>
          <button
            type="button"
            onClick={onAutoEnhance}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1d4ed8] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700"
          >
            <Sparkles className="h-4 w-4" />
            <span>Otomatik Düzelt</span>
          </button>
        </div>
      </div>

      {/* Sekmeler */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => {
            setActiveTab('framing');
            if (brushMode !== 'none') onChangeBrushMode('none');
          }}
          className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'framing'
              ? 'bg-white text-[#0f294a] shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sliders className="h-3.5 w-3.5" />
          <span>Kadraj</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('background')}
          className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'background'
              ? 'bg-white text-[#0f294a] shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Eraser className="h-3.5 w-3.5" />
          <span>Arka Plan & Saç</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('tone');
            if (brushMode !== 'none') onChangeBrushMode('none');
          }}
          className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'tone'
              ? 'bg-white text-[#0f294a] shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <SunMedium className="h-3.5 w-3.5" />
          <span>Işık & Renk</span>
        </button>
      </div>

      {/* Sekme İçerikleri */}
      {activeTab === 'framing' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onAutoFrame}
              disabled={!faceDetection.detected}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0f294a] px-3 text-xs font-semibold text-white transition hover:bg-[#163a68] disabled:opacity-45"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>Akıllı Kadrajla</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onChangeTransform((prev) => ({
                    ...prev,
                    rotation: prev.rotation - 90,
                  }))
                }
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                title="Sola 90° döndür"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>-90°</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onChangeTransform((prev) => ({
                    ...prev,
                    rotation: prev.rotation + 90,
                  }))
                }
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                title="Sağa 90° döndür"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>+90°</span>
              </button>
            </div>
          </div>

          {!faceDetection.detected && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {faceDetection.errorMessage ??
                'Yüz otomatik algılanamadı. Aşağıdaki kontrollerle veya görseli sürükleyerek manuel kadrajlayın.'}
            </p>
          )}

          <div>
            <div className="mb-1 flex justify-between text-xs font-medium text-slate-700">
              <span>Yakınlaştırma / Kırpma</span>
              <span className="font-bold">%{Math.round(transform.zoom * 100)}</span>
            </div>
            <input
              type="range"
              min={0.7}
              max={2.8}
              step={0.02}
              value={transform.zoom}
              onChange={(e) =>
                onChangeTransform((prev) => ({ ...prev, zoom: Number(e.target.value) }))
              }
              className="studio-range w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-medium text-slate-700">
              <span>Yatay Konum</span>
              <span className="font-bold">{Math.round(transform.offsetX * 100)}%</span>
            </div>
            <input
              type="range"
              min={-0.5}
              max={0.5}
              step={0.01}
              value={transform.offsetX}
              onChange={(e) =>
                onChangeTransform((prev) => ({
                  ...prev,
                  offsetX: Number(e.target.value),
                }))
              }
              className="studio-range w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-medium text-slate-700">
              <span>Dikey Konum</span>
              <span className="font-bold">{Math.round(transform.offsetY * 100)}%</span>
            </div>
            <input
              type="range"
              min={-0.5}
              max={0.5}
              step={0.01}
              value={transform.offsetY}
              onChange={(e) =>
                onChangeTransform((prev) => ({
                  ...prev,
                  offsetY: Number(e.target.value),
                }))
              }
              className="studio-range w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-medium text-slate-700">
              <span>İnce Döndürme</span>
              <span className="font-bold">{transform.rotation}°</span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              step={0.5}
              value={transform.rotation}
              onChange={(e) =>
                onChangeTransform((prev) => ({
                  ...prev,
                  rotation: Number(e.target.value),
                }))
              }
              className="studio-range w-full"
            />
          </div>
        </div>
      )}

      {activeTab === 'background' && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Beyaz Arka Plan</p>
              <p className="text-xs text-slate-600">
                Kişiyi arka plandan ayırıp stüdyo beyazı (#FFFFFF) fon uygular.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={adjustments.whiteBackground}
              disabled={!segAvailable}
              onClick={() =>
                onChangeAdjustments((prev) => ({
                  ...prev,
                  whiteBackground: !prev.whiteBackground,
                }))
              }
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition disabled:opacity-45 ${
                adjustments.whiteBackground && segAvailable
                  ? 'bg-[#1d4ed8]'
                  : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                  adjustments.whiteBackground && segAvailable
                    ? 'translate-x-6'
                    : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {!segAvailable ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              {segmentation?.errorMessage ??
                'Arka plan ayrıştırma modeli şu anda kullanılamıyor. Diğer düzenleme ve dışa aktarma araçlarını kullanmaya devam edebilirsiniz.'}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Kıvırcık / Uzun Saç Kenar Netleştirme & Renk Arındırma
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Bukle aralarındaki duvar rengi kalıntısını azaltır.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={adjustments.edgeRefinement}
                  disabled={!adjustments.whiteBackground}
                  onClick={() =>
                    onChangeAdjustments((prev) => ({
                      ...prev,
                      edgeRefinement: !prev.edgeRefinement,
                    }))
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition disabled:opacity-45 ${
                    adjustments.edgeRefinement && adjustments.whiteBackground
                      ? 'bg-[#1d4ed8]'
                      : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                      adjustments.edgeRefinement && adjustments.whiteBackground
                        ? 'translate-x-6'
                        : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-medium text-slate-700">
                  <span>Saç & Omuz Kenar Yumuşatma</span>
                  <span className="font-bold">%{adjustments.edgeFeather}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  disabled={!adjustments.whiteBackground}
                  value={adjustments.edgeFeather}
                  onChange={(e) =>
                    onChangeAdjustments((prev) => ({
                      ...prev,
                      edgeFeather: Number(e.target.value),
                    }))
                  }
                  className="studio-range w-full disabled:opacity-50"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-medium text-slate-700">
                  <span>Arka Plan Ayrım Hassasiyeti</span>
                  <span className="font-bold">%{adjustments.maskThreshold}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  disabled={!adjustments.whiteBackground}
                  value={adjustments.maskThreshold}
                  onChange={(e) =>
                    onChangeAdjustments((prev) => ({
                      ...prev,
                      maskThreshold: Number(e.target.value),
                    }))
                  }
                  className="studio-range w-full disabled:opacity-50"
                />
              </div>

              {/* Saç / Kenar Rötüş Fırçası */}
              {adjustments.whiteBackground && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Paintbrush className="h-3.5 w-3.5 text-[#1d4ed8]" />
                      <span className="text-xs font-bold text-slate-800">
                        Saç / Kenar Rötüş Fırçası
                      </span>
                    </div>
                    {hasRetouchStrokes && (
                      <button
                        type="button"
                        onClick={onClearRetouch}
                        className="text-[11px] font-semibold text-red-600 hover:underline"
                      >
                        Fırça İzlerini Temizle
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onChangeBrushMode('none')}
                      className={`h-8 rounded-lg border text-[11px] font-semibold transition ${
                        brushMode === 'none'
                          ? 'border-[#0f294a] bg-[#0f294a] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Kaydırma
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeBrushMode('keep')}
                      className={`h-8 rounded-lg border text-[11px] font-semibold transition ${
                        brushMode === 'keep'
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Saçı Koru
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeBrushMode('erase')}
                      className={`h-8 rounded-lg border text-[11px] font-semibold transition ${
                        brushMode === 'erase'
                          ? 'border-blue-700 bg-blue-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Fon Temizle
                    </button>
                  </div>

                  {brushMode !== 'none' && (
                    <div>
                      <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-600">
                        <span>Fırça Boyutu</span>
                        <span className="font-bold">{brushSizePx} px</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={54}
                        step={2}
                        value={brushSizePx}
                        onChange={(e) => onChangeBrushSizePx(Number(e.target.value))}
                        className="studio-range w-full"
                      />
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'tone' && (
        <div className="space-y-3.5">
          <div>
            <div className="mb-1 flex justify-between text-xs font-medium text-slate-700">
              <span>Parlaklık</span>
              <span className="font-bold">
                {adjustments.brightness > 0
                  ? `+${adjustments.brightness}`
                  : adjustments.brightness}
              </span>
            </div>
            <input
              type="range"
              min={-50}
              max={50}
              step={2}
              value={adjustments.brightness}
              onChange={(e) =>
                onChangeAdjustments((prev) => ({
                  ...prev,
                  brightness: Number(e.target.value),
                }))
              }
              className="studio-range w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-medium text-slate-700">
              <span>Kontrast</span>
              <span className="font-bold">
                {adjustments.contrast > 0
                  ? `+${adjustments.contrast}`
                  : adjustments.contrast}
              </span>
            </div>
            <input
              type="range"
              min={-50}
              max={50}
              step={2}
              value={adjustments.contrast}
              onChange={(e) =>
                onChangeAdjustments((prev) => ({
                  ...prev,
                  contrast: Number(e.target.value),
                }))
              }
              className="studio-range w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-medium text-slate-700">
              <span>Doygunluk</span>
              <span className="font-bold">
                {adjustments.saturation > 0
                  ? `+${adjustments.saturation}`
                  : adjustments.saturation}
              </span>
            </div>
            <input
              type="range"
              min={-50}
              max={50}
              step={2}
              value={adjustments.saturation}
              onChange={(e) =>
                onChangeAdjustments((prev) => ({
                  ...prev,
                  saturation: Number(e.target.value),
                }))
              }
              className="studio-range w-full"
            />
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1d4ed8]" />
            <span>
              Biyometrik doğruluk için yüz şekli değiştirme, inceltme veya yapay
              güzelleştirme filtreleri uygulanmaz.
            </span>
          </div>
        </div>
      )}

      {/* Orijinale Dön */}
      <div className="flex justify-end border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={onResetAll}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Orijinal Fotoğrafa Dön
        </button>
      </div>
    </div>
  );
};
