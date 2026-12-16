import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, MonitorSmartphone, Share, X } from 'lucide-react';
import { usePWAInstall } from '../lib/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const guideModal = showGuide ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-xl bg-[#0E131D] border border-slate-700 p-5 shadow-2xl space-y-3 text-left">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-semibold text-white inline-flex items-center gap-2">
            <MonitorSmartphone className="w-4 h-4 text-cyan-400" />
            <span>{isIOS ? 'Instalar no iPhone / iPad' : 'Instalar App Blubeck'}</span>
          </h3>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIOS ? (
          <ol className="text-xs text-slate-300 space-y-2 leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="font-mono text-cyan-400 font-semibold">1.</span>
              <span>
                Toque no botão{' '}
                <strong className="text-white inline-flex items-center gap-1">
                  Compartilhar <Share className="w-3 h-3 inline" />
                </strong>{' '}
                na barra do Safari.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono text-cyan-400 font-semibold">2.</span>
              <span>
                Role para baixo e toque em{' '}
                <strong className="text-white">Adicionar à Tela de Início</strong>.
              </span>
            </li>
          </ol>
        ) : (
          <ol className="text-xs text-slate-300 space-y-2 leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="font-mono text-cyan-400 font-semibold">1.</span>
              <span>
                Abra este aplicativo diretamente na aba principal do navegador (Chrome, Edge ou Android).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono text-cyan-400 font-semibold">2.</span>
              <span>
                Toque no ícone de <strong className="text-white">Instalar aplicativo</strong> na barra de endereço ou no menu (<strong className="text-white">⋮</strong>) em <strong className="text-white">Adicionar à tela inicial</strong>.
              </span>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={() => setShowGuide(false)}
          className="w-full py-2 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 transition-colors"
        >
          Entendi
        </button>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 border border-cyan-500/40 transition-colors whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-800 text-cyan-300 hover:bg-slate-700 border border-cyan-500/40 transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Download className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        <span>Instalar App</span>
      </button>

      {guideModal && (typeof document !== 'undefined' ? createPortal(guideModal, document.body) : guideModal)}
    </>
  );
};
