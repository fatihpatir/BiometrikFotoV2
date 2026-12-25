import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Info, Ruler, RotateCcw } from 'lucide-react';
import { PhotoProfile, ProfileId } from '../../types/photo';
import { DEFAULT_PROFILES, mmToPx, pxToMm } from '../../data/profiles';

interface ProfileEditorPanelProps {
  profiles: PhotoProfile[];
  activeProfile: PhotoProfile;
  onSelectProfile: (id: ProfileId) => void;
  onUpdateProfile: (updated: PhotoProfile) => void;
}

export const ProfileEditorPanel: React.FC<ProfileEditorPanelProps> = ({
  profiles,
  activeProfile,
  onSelectProfile,
  onUpdateProfile,
}) => {
  const [expanded, setExpanded] = useState(false);

  const handleMmChange = (field: 'widthMm' | 'heightMm', rawValue: string) => {
    const val = Math.max(10, Math.min(200, Number(rawValue) || 10));
    const widthMm = field === 'widthMm' ? val : activeProfile.widthMm;
    const heightMm = field === 'heightMm' ? val : activeProfile.heightMm;
    onUpdateProfile({
      ...activeProfile,
      widthMm,
      heightMm,
      targetWidthPx: mmToPx(widthMm, activeProfile.dpi),
      targetHeightPx: mmToPx(heightMm, activeProfile.dpi),
    });
  };

  const handlePxChange = (
    field: 'targetWidthPx' | 'targetHeightPx',
    rawValue: string,
  ) => {
    const val = Math.max(100, Math.min(3000, Math.round(Number(rawValue) || 100)));
    const targetWidthPx =
      field === 'targetWidthPx' ? val : activeProfile.targetWidthPx;
    const targetHeightPx =
      field === 'targetHeightPx' ? val : activeProfile.targetHeightPx;
    onUpdateProfile({
      ...activeProfile,
      targetWidthPx,
      targetHeightPx,
      widthMm: pxToMm(targetWidthPx, activeProfile.dpi),
      heightMm: pxToMm(targetHeightPx, activeProfile.dpi),
    });
  };

  const handleDpiChange = (rawValue: string) => {
    const dpi = Math.max(72, Math.min(600, Math.round(Number(rawValue) || 300)));
    onUpdateProfile({
      ...activeProfile,
      dpi,
      targetWidthPx: mmToPx(activeProfile.widthMm, dpi),
      targetHeightPx: mmToPx(activeProfile.heightMm, dpi),
    });
  };

  const handleResetProfile = () => {
    const original = DEFAULT_PROFILES.find((p) => p.id === activeProfile.id);
    if (original) {
      onUpdateProfile({ ...original });
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Ruler className="h-4 w-4 text-[#1d4ed8]" />
          <span className="text-sm font-bold text-slate-900">Fotoğraf Profili</span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          <span>{expanded ? 'Ölçüleri Gizle' : 'Ölçüleri Düzenle'}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      <div className="mt-3">
        <label htmlFor="profile-select" className="sr-only">
          Fotoğraf profili seçin
        </label>
        <select
          id="profile-select"
          value={activeProfile.id}
          onChange={(e) => onSelectProfile(e.target.value as ProfileId)}
          className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
        >
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} — {p.widthMm}×{p.heightMm} mm ({p.targetWidthPx}×{p.targetHeightPx} px)
            </option>
          ))}
        </select>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
          {activeProfile.widthMm} × {activeProfile.heightMm} mm
        </span>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
          {activeProfile.targetWidthPx} × {activeProfile.targetHeightPx} px
        </span>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
          {activeProfile.dpi} DPI
        </span>
        {activeProfile.maxFileSizeKb ? (
          <span className="rounded-md bg-blue-50 px-2 py-0.5 font-medium text-[#0f294a]">
            Maks. {activeProfile.maxFileSizeKb} KB
          </span>
        ) : null}
      </div>

      <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1d4ed8]" />
        <span>{activeProfile.standardNote}</span>
      </div>

      {expanded && (
        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-600">
                Genişlik (mm)
              </span>
              <input
                type="number"
                min={10}
                max={200}
                step="0.5"
                value={activeProfile.widthMm}
                onChange={(e) => handleMmChange('widthMm', e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2.5 text-sm font-medium text-slate-900"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-600">
                Yükseklik (mm)
              </span>
              <input
                type="number"
                min={10}
                max={200}
                step="0.5"
                value={activeProfile.heightMm}
                onChange={(e) => handleMmChange('heightMm', e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2.5 text-sm font-medium text-slate-900"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-600">
                Genişlik (px)
              </span>
              <input
                type="number"
                min={100}
                max={3000}
                value={activeProfile.targetWidthPx}
                onChange={(e) => handlePxChange('targetWidthPx', e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2.5 text-sm font-medium text-slate-900"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-600">
                Yükseklik (px)
              </span>
              <input
                type="number"
                min={100}
                max={3000}
                value={activeProfile.targetHeightPx}
                onChange={(e) => handlePxChange('targetHeightPx', e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2.5 text-sm font-medium text-slate-900"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-600">DPI</span>
              <input
                type="number"
                min={72}
                max={600}
                value={activeProfile.dpi}
                onChange={(e) => handleDpiChange(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2.5 text-sm font-medium text-slate-900"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <span>Maks. Boyut (KB):</span>
              <input
                type="number"
                min={0}
                max={10240}
                placeholder="Sınırsız"
                value={activeProfile.maxFileSizeKb ?? ''}
                onChange={(e) => {
                  const val = e.target.value.trim();
                  onUpdateProfile({
                    ...activeProfile,
                    maxFileSizeKb: val ? Math.max(20, Number(val)) : null,
                  });
                }}
                className="h-8 w-24 rounded-lg border border-slate-300 px-2 text-xs font-semibold text-slate-900"
              />
            </label>

            <button
              type="button"
              onClick={handleResetProfile}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Varsayılana Dön
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
