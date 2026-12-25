import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { ValidationItem, ValidationSummary } from '../../types/photo';

interface ValidationPanelProps {
  summary: ValidationSummary | null;
}

function Badge({ item }: { item: ValidationItem }) {
  if (item.level === 'pass') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
        <CheckCircle2 className="h-3 w-3" />
        {item.levelLabel}
      </span>
    );
  }
  if (item.level === 'warn') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
        <AlertTriangle className="h-3 w-3" />
        {item.levelLabel}
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-800">
      <AlertCircle className="h-3 w-3" />
      {item.levelLabel}
    </span>
  );
}

export const ValidationPanel: React.FC<ValidationPanelProps> = ({ summary }) => {
  if (!summary) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <p className="text-sm font-semibold text-slate-800">Fotoğraf Kontrol Paneli</p>
        <p className="mt-1 text-xs text-slate-500">Kontroller hesaplanıyor...</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-900">Fotoğraf Kontrol Paneli</h2>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            summary.overallLevel === 'pass'
              ? 'bg-emerald-100 text-emerald-800'
              : summary.overallLevel === 'warn'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-red-100 text-red-800'
          }`}
        >
          {summary.overallLevel === 'pass'
            ? 'Uygun görünüyor'
            : summary.overallLevel === 'warn'
              ? 'Kontrol edilmeli'
              : 'Düzeltilmeli'}
        </span>
      </div>

      <ul className="space-y-2">
        {summary.items.map((item) => (
          <li
            key={item.id}
            className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">{item.label}</span>
              <Badge item={item} />
            </div>
            <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
              {item.detail}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
        <span>
          Bu kontroller cihaz içi teknik tahmindir; resmi kurum kabulünü veya vize
          onayını garanti etmez.
        </span>
      </div>
    </div>
  );
};
