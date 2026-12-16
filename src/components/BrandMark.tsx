import React from 'react';
import { PWAInstallButton } from './PWAInstallButton';

interface BrandMarkProps {
  onClick?: () => void;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ onClick }) => {
  const brandHeader = (
    <div className="flex flex-col items-start leading-tight text-left">
      <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
        Blubeck Neural AI
      </span>
      <div className="flex items-center gap-1.5 mt-0.5">
        <img
          src="/assets/aistudio/Image_November_27__2026_-_10_14AM_c8bef8cf"
          alt="Administrador Raimundo Netto"
          className="w-6 h-6 rounded-full object-cover object-top border border-cyan-400/70 shrink-0 shadow-sm"
        />
        <span
          aria-hidden="true"
          className="inline-flex items-center justify-center w-4 h-4 rounded bg-gradient-to-br from-cyan-500 to-blue-600 text-[9px] font-extrabold tracking-tighter text-slate-950 shrink-0 shadow-sm"
        >
          RN
        </span>
        <span className="text-[11px] font-medium tracking-wide text-slate-400 whitespace-nowrap">
          Administrador Raimundo Netto
        </span>
      </div>
    </div>
  );

  return (
    <div className="shrink-0 flex flex-col items-start gap-1.5">
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="focus:outline-none hover:opacity-90 transition-opacity"
        >
          {brandHeader}
        </button>
      ) : (
        <div>{brandHeader}</div>
      )}
      <PWAInstallButton compact />
    </div>
  );
};
