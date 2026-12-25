import React, { useRef, useState } from 'react';
import {
  Check,
  Columns2,
  Eye,
  EyeOff,
  Paintbrush,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  EditorTransform,
  PhotoProfile,
  RetouchBrushMode,
} from '../../types/photo';

export type ApprovalStatus = 'idle' | 'pending' | 'approved';

interface EditorCanvasPreviewProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  originalDataUrl: string;
  profile: PhotoProfile;
  transform: EditorTransform;
  onChangeTransform: (updater: (prev: EditorTransform) => EditorTransform) => void;
  analyzingAi: boolean;
  brushMode: RetouchBrushMode;
  onExitBrushMode: () => void;
  onBrushPaintAt: (normOutX: number, normOutY: number) => void;
  approvalStatus: ApprovalStatus;
  autoEnhanceNotes: string[];
  onApproveAutoFix: () => void;
  onRevertAutoFix: () => void;
}

export const EditorCanvasPreview: React.FC<EditorCanvasPreviewProps> = ({
  canvasRef,
  originalDataUrl,
  profile,
  transform,
  onChangeTransform,
  analyzingAi,
  brushMode,
  onExitBrushMode,
  onBrushPaintAt,
  approvalStatus,
  autoEnhanceNotes,
  onApproveAutoFix,
  onRevertAutoFix,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origOffsetX: 0,
    origOffsetY: 0,
  });

  const [showGuides, setShowGuides] = useState(true);
  const [compareMode, setCompareMode] = useState<'edited' | 'original'>('edited');

  const aspectRatio = profile.targetWidthPx / Math.max(1, profile.targetHeightPx);
  const isBrushActive = brushMode !== 'none' && compareMode === 'edited';

  const getNormalizedContainerPoint = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return {
      x: (clientX - rect.left) / rect.width,
      y: (clientY - rect.top) / rect.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (compareMode === 'original') return;
    e.currentTarget.setPointerCapture(e.pointerId);

    if (isBrushActive) {
      dragStateRef.current.active = true;
      const pt = getNormalizedContainerPoint(e.clientX, e.clientY);
      if (pt) onBrushPaintAt(pt.x, pt.y);
      return;
    }

    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: transform.offsetX,
      origOffsetY: transform.offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || !containerRef.current) return;

    if (isBrushActive) {
      const pt = getNormalizedContainerPoint(e.clientX, e.clientY);
      if (pt) onBrushPaintAt(pt.x, pt.y);
      return;
    }

    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dx = (e.clientX - dragStateRef.current.startX) / rect.width;
    const dy = (e.clientY - dragStateRef.current.startY) / rect.height;

    onChangeTransform((prev) => ({
      ...prev,
      offsetX: Number(
        Math.min(0.65, Math.max(-0.65, dragStateRef.current.origOffsetX + dx)).toFixed(4),
      ),
      offsetY: Number(
        Math.min(0.65, Math.max(-0.65, dragStateRef.current.origOffsetY + dy)).toFixed(4),
      ),
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current.active) {
      dragStateRef.current.active = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setCompareMode((m) => (m === 'edited' ? 'original' : 'edited'))
            }
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
              compareMode === 'original'
                ? 'border-[#1d4ed8] bg-blue-50 text-[#0f294a]'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            <span>
              {compareMode === 'original' ? 'Düzenlenene Dön' : 'Orijinal ile Karşılaştır'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowGuides((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            {showGuides ? (
              <Eye className="h-3.5 w-3.5 text-[#1d4ed8]" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 text-slate-400" />
            )}
            <span>Rehber Çizgiler</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onChangeTransform((prev) => ({
                ...prev,
                zoom: Number(Math.max(0.7, prev.zoom - 0.08).toFixed(2)),
              }))
            }
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            aria-label="Uzaklaştır"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[3.2rem] text-center text-xs font-bold text-slate-700">
            %{Math.round(transform.zoom * 100)}
          </span>
          <button
            type="button"
            onClick={() =>
              onChangeTransform((prev) => ({
                ...prev,
                zoom: Number(Math.min(2.8, prev.zoom + 0.08).toFixed(2)),
              }))
            }
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            aria-label="Yakınlaştır"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        </div>
      </div>

      {isBrushActive && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-950">
          <div className="flex items-center gap-2 font-semibold">
            <Paintbrush className="h-3.5 w-3.5 text-[#1d4ed8]" />
            <span>
              {brushMode === 'keep'
                ? 'Saçı Koru Fırçası aktif: Kesilen saç telleri üzerine dokunun'
                : 'Arka Plan Temizle Fırçası aktif: Kalan leke üzerine dokunun'}
            </span>
          </div>
          <button
            type="button"
            onClick={onExitBrushMode}
            className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#0f294a] border border-blue-200 hover:bg-blue-100"
          >
            Kaydırma Moduna Geç
          </button>
        </div>
      )}

      {/* Çalışma Tuvali */}
      <div className="flex justify-center rounded-2xl bg-slate-100/90 p-3 sm:p-5">
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ aspectRatio: String(aspectRatio) }}
          className={`relative w-full max-w-[340px] select-none overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm ${
            compareMode === 'edited'
              ? isBrushActive
                ? 'cursor-crosshair touch-none'
                : 'cursor-grab active:cursor-grabbing touch-none'
              : ''
          }`}
        >
          <canvas
            ref={canvasRef}
            className={`h-full w-full object-contain ${
              compareMode === 'original' ? 'hidden' : 'block'
            }`}
          />

          {compareMode === 'original' && (
            <div className="relative h-full w-full bg-slate-900">
              <img
                src={originalDataUrl}
                alt="Orijinal fotoğraf"
                className="h-full w-full object-contain"
              />
              <span className="absolute left-2.5 top-2.5 rounded-full bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-white">
                Orijinal Fotoğraf
              </span>
            </div>
          )}

          {/* Biyometrik Hizalama Rehberleri (çıktıya basılmaz) */}
          {showGuides && compareMode === 'edited' && (
            <svg
              viewBox="0 0 100 120"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <line
                x1="50"
                y1="0"
                x2="50"
                y2="120"
                stroke="rgba(29, 78, 216, 0.35)"
                strokeWidth="0.6"
                strokeDasharray="2 2"
              />
              <line
                x1="8"
                y1={profile.eyeTopRatioRange.ideal * 120}
                x2="92"
                y2={profile.eyeTopRatioRange.ideal * 120}
                stroke="rgba(14, 165, 233, 0.7)"
                strokeWidth="0.7"
                strokeDasharray="3 2"
              />
              <ellipse
                cx="50"
                cy="52"
                rx="26"
                ry="35"
                fill="none"
                stroke="rgba(29, 78, 216, 0.45)"
                strokeWidth="0.7"
                strokeDasharray="2.5 2"
              />
            </svg>
          )}

          {analyzingAi && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/75 backdrop-blur-[1px]">
              <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-sm">
                Yüz ve saç sınırları analiz ediliyor...
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Otomatik Düzeltme Onay / Geri Al Çubuğu */}
      {approvalStatus === 'pending' && (
        <div className="mt-3 rounded-2xl border border-blue-200 bg-blue-50/90 p-3.5">
          <p className="text-xs font-bold text-[#0f294a]">
            Otomatik biyometrik düzeltme uygulandı. Onaylıyor musunuz?
          </p>
          {autoEnhanceNotes.length > 0 && (
            <p className="mt-1 text-[11px] text-slate-700">
              {autoEnhanceNotes.join(' • ')}
            </p>
          )}
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onApproveAutoFix}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0f294a] px-3.5 text-xs font-bold text-white transition hover:bg-[#163a68]"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Beğendim, Onayla</span>
            </button>
            <button
              type="button"
              onClick={onRevertAutoFix}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Geri Al</span>
            </button>
          </div>
        </div>
      )}

      {approvalStatus === 'approved' && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900">
          <span className="inline-flex items-center gap-1.5">
            <Check className="h-4 w-4 text-emerald-600" />
            Düzenlenen fotoğraf onaylandı — indirmeye hazır.
          </span>
          <button
            type="button"
            onClick={onRevertAutoFix}
            className="text-[11px] font-bold text-emerald-800 hover:underline"
          >
            Geri Al
          </button>
        </div>
      )}

      {!isBrushActive && (
        <p className="mt-2.5 text-center text-xs text-slate-500">
          Fotoğrafı parmağınızla veya fareyle sürükleyerek kadraj içinde kaydırabilirsiniz.
        </p>
      )}
    </div>
  );
};
