import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Minimize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';

const PROMO_VIDEO_SRC = '/assets/aistudio/promo_blubeck_v2_fast.mp4';

export const FloatingPromoVideo: React.FC = () => {
  const moverRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hoveringRef = useRef(false);
  const autoPlayedOnceRef = useRef(false);

  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);
  const [minimized, setMinimized] = useState(false);

  const attemptAutoPlayOnce = () => {
    const vid = videoRef.current;
    if (!vid || minimized || autoPlayedOnceRef.current || hasEnded) return;
    autoPlayedOnceRef.current = true;
    vid.muted = true;
    setMuted(true);
    setPaused(false);
    void vid.play().catch(() => {
      setPaused(true);
    });
  };

  useEffect(() => {
    const el = moverRef.current;
    if (!el || typeof window === 'undefined') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      el.style.transform = 'translate3d(0, 88px, 0)';
      return;
    }

    let rafId = 0;
    let y = 84;
    let direction = 1; // 1 = descendo (cima -> baixo), -1 = subindo (baixo -> cima)

    const step = () => {
      const boxH = el.offsetHeight || 260;
      const minY = 76;
      const maxY = Math.max(minY + 24, window.innerHeight - boxH - 16);

      if (!hoveringRef.current) {
        y += direction * 0.45;
      }

      if (y <= minY) {
        y = minY;
        direction = 1;
      } else if (y >= maxY) {
        y = maxY;
        direction = -1;
      }

      el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [minimized]);

  const handleVideoEnded = () => {
    const vid = videoRef.current;
    setHasEnded(true);
    setPaused(true);
    setMinimized(true);
    if (vid) {
      vid.pause();
      try {
        vid.currentTime = 0.25;
      } catch {
        // Ignore seek error if stream not seekable yet
      }
    }
  };

  const handleManualPlayWithSound = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (hasEnded) {
      try {
        vid.currentTime = 0;
      } catch {
        // Ignore seek error
      }
    }
    vid.muted = false;
    setMuted(false);
    setHasEnded(false);
    setPaused(false);
    void vid.play().catch(() => {
      vid.muted = true;
      setMuted(true);
      void vid.play().catch(() => {});
    });
  };

  const toggleSound = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const nextMuted = !muted;
    vid.muted = nextMuted;
    setMuted(nextMuted);
    if (paused || hasEnded) {
      if (hasEnded) {
        try {
          vid.currentTime = 0;
        } catch {
          // Ignore seek error
        }
      }
      setHasEnded(false);
      setPaused(false);
      void vid.play().catch(() => {});
    }
  };

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused || hasEnded) {
      handleManualPlayWithSound();
    } else {
      setPaused(true);
      vid.pause();
    }
  };

  const node = (
    <div
      className="fixed inset-y-0 left-2.5 sm:left-4 z-40 pointer-events-none select-none"
      aria-label="Vídeo de apresentação Blubeck Neural"
    >
      <div
        ref={moverRef}
        style={{ transform: 'translate3d(0, 84px, 0)' }}
        onMouseEnter={() => {
          hoveringRef.current = true;
        }}
        onMouseLeave={() => {
          hoveringRef.current = false;
        }}
        className="pointer-events-auto will-change-transform"
      >
        {minimized ? (
          <button
            type="button"
            onClick={() => setMinimized(false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0A0F18]/95 border border-cyan-500/50 text-xs font-semibold text-cyan-300 shadow-[0_8px_24px_rgba(0,0,0,0.6)] hover:border-cyan-400 hover:text-white transition-colors"
            title="Abrir vídeo"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Vídeo</span>
          </button>
        ) : (
          <div className="w-32 sm:w-40 md:w-44 rounded-2xl overflow-hidden border border-cyan-500/45 shadow-[0_12px_32px_rgba(0,0,0,0.55)]">
            <div className="relative aspect-[9/16] max-h-[calc(100vh-120px)]">
              <video
                ref={videoRef}
                src={PROMO_VIDEO_SRC}
                autoPlay
                muted={muted}
                playsInline
                preload="auto"
                onLoadedData={attemptAutoPlayOnce}
                onCanPlay={attemptAutoPlayOnce}
                onPlay={() => {
                  setPaused(false);
                  setHasEnded(false);
                }}
                onPause={() => setPaused(true)}
                onEnded={handleVideoEnded}
                onClick={togglePlay}
                className="w-full h-full object-cover cursor-pointer block"
              />

              <button
                type="button"
                onClick={() => setMinimized(true)}
                className="absolute top-1.5 right-1.5 p-1 rounded bg-slate-950/70 border border-slate-700/70 text-slate-200 hover:text-white"
                title="Minimizar vídeo"
              >
                <Minimize2 className="w-3 h-3" />
              </button>

              {(hasEnded || paused) && (
                <div className="absolute inset-0 bg-slate-950/35 flex items-center justify-center p-2 pointer-events-none">
                  <button
                    type="button"
                    onClick={handleManualPlayWithSound}
                    className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs shadow-lg hover:bg-cyan-400 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{hasEnded ? 'Ouvir Novamente' : 'Assistir & Ouvir'}</span>
                  </button>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 p-1.5 flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="p-1 rounded-md bg-slate-950/75 border border-slate-700/70 text-slate-200 hover:text-white"
                  title={paused || hasEnded ? 'Reproduzir manualmente' : 'Pausar'}
                >
                  {paused || hasEnded ? (
                    <Play className="w-3 h-3" />
                  ) : (
                    <Pause className="w-3 h-3" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleSound}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors ${
                    muted
                      ? 'bg-cyan-500/95 border-cyan-400 text-slate-950 hover:bg-cyan-400'
                      : 'bg-slate-950/80 border-emerald-500/50 text-emerald-300 hover:text-white'
                  }`}
                  title={muted ? 'Ativar som do vídeo' : 'Silenciar vídeo'}
                >
                  {muted ? (
                    <>
                      <VolumeX className="w-3 h-3" />
                      <span>Ouvir Som</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3 h-3" />
                      <span>Áudio Ativo</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(node, document.body);
  }
  return node;
};
