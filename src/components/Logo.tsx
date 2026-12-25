import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ size = 'md', showTagline = false }) => {
  const iconBoxClass =
    size === 'lg'
      ? 'h-12 w-12 rounded-2xl'
      : size === 'sm'
        ? 'h-8 w-8 rounded-xl'
        : 'h-10 w-10 rounded-xl';

  const textClass =
    size === 'lg'
      ? 'text-2xl sm:text-3xl font-bold tracking-tight text-slate-900'
      : size === 'sm'
        ? 'text-base font-bold tracking-tight text-slate-900'
        : 'text-xl font-bold tracking-tight text-slate-900';

  return (
    <div className="inline-flex items-center gap-3">
      <div
        className={`${iconBoxClass} flex shrink-0 items-center justify-center bg-gradient-to-br from-[#0f294a] to-[#1d4ed8] shadow-sm`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 64 64" className="h-[68%] w-[68%]" fill="none">
          <path
            d="M14 22V15C14 13.343 15.343 12 17 12H24"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M50 22V15C50 13.343 48.657 12 47 12H40"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M14 42V49C14 50.657 15.343 52 17 52H24"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M50 42V49C50 50.657 48.657 52 47 52H40"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="32" cy="26" r="7.5" fill="#FFFFFF" />
          <path
            d="M19 46C19 39.373 24.82 34 32 34C39.18 34 45 39.373 45 46V47H19V46Z"
            fill="#FFFFFF"
          />
          <circle cx="48" cy="16" r="3" fill="#38bdf8" />
        </svg>
      </div>
      <div className="flex flex-col text-left">
        <span className={textClass}>
          Biometrik<span className="text-[#1d4ed8]">Foto</span>
        </span>
        {showTagline && (
          <span className="text-xs sm:text-sm font-medium text-slate-600">
            Fotoğrafını çek, biyometrik fotoğrafın hazır olsun!
          </span>
        )}
      </div>
    </div>
  );
};
