import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Film,
  Globe,
  KeyRound,
  Lock,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  Type as TypeIcon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  GeneratedLinkInfo,
  PhotoEditSpec,
  PhotoFrameStyle,
  TextOverlayBgStyle,
  TextOverlayPosition,
  VectorArtSpec,
  VideoAspectRatio,
  VideoEditSpec,
} from '../types/app';

const TEXT_COLOR_SWATCHES = ['#FFFFFF', '#FACC15', '#22D3EE', '#F43F5E', '#10B981', '#0F172A'];

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, 4);
}

function drawCanvasTextOverlay(
  ctx: CanvasRenderingContext2D,
  opts: {
    text: string;
    x: number;
    y: number;
    width: number;
    height: number;
    position: TextOverlayPosition;
    color: string;
    bgStyle: TextOverlayBgStyle;
    fontSize: number;
  }
) {
  const clean = opts.text.trim();
  if (!clean) return;

  const scaleFactor = Math.max(0.65, opts.width / 640);
  const px = Math.round(Math.min(64, Math.max(14, opts.fontSize * scaleFactor)));
  const lineHeight = Math.round(px * 1.24);

  ctx.save();
  ctx.font = `700 ${px}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxTextW = Math.max(120, opts.width - 48);
  const lines = wrapTextLines(ctx, clean.slice(0, 140), maxTextW);
  if (lines.length === 0) {
    ctx.restore();
    return;
  }

  const blockH = lines.length * lineHeight + 20;
  const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const pillW = Math.min(opts.width - 24, maxLineW + 34);

  let boxY = opts.y + opts.height - blockH - 16;
  if (opts.position === 'top') {
    boxY = opts.y + 16;
  } else if (opts.position === 'center') {
    boxY = opts.y + Math.round((opts.height - blockH) / 2);
  }

  if (opts.bgStyle === 'bar') {
    ctx.fillStyle = 'rgba(7, 9, 14, 0.78)';
    ctx.fillRect(opts.x, boxY, opts.width, blockH);
  } else if (opts.bgStyle === 'pill') {
    const pillX = opts.x + Math.round((opts.width - pillW) / 2);
    ctx.fillStyle = 'rgba(7, 9, 14, 0.82)';
    ctx.beginPath();
    ctx.roundRect(pillX, boxY, pillW, blockH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  const centerX = opts.x + opts.width / 2;
  const firstLineY = boxY + 10 + lineHeight / 2;

  lines.forEach((line, idx) => {
    const lineY = firstLineY + idx * lineHeight;
    if (opts.bgStyle === 'none') {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 8;
      ctx.lineWidth = Math.max(3, Math.round(px * 0.14));
      ctx.strokeStyle = 'rgba(4, 7, 14, 0.92)';
      ctx.strokeText(line, centerX, lineY);
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = opts.color || '#FFFFFF';
    ctx.fillText(line, centerX, lineY);
  });

  ctx.restore();
}

export const MODERN_PHOTO_PRESETS: Array<{ id: string; label: string; spec: Partial<PhotoEditSpec> }> = [
  {
    id: 'ai',
    label: 'IA Blubeck',
    spec: {},
  },
  {
    id: 'neon',
    label: 'Neon Cyberpunk',
    spec: {
      brightness: 108,
      contrast: 126,
      saturate: 138,
      sepia: 0,
      grayscale: 0,
      hueRotate: 8,
      blur: 0,
      duotoneColor: '#06B6D4',
      duotoneOpacity: 0.28,
      vignette: 0.48,
      glow: 0.35,
      frameStyle: 'neon-border',
      presetName: 'Neon Cyberpunk',
    },
  },
  {
    id: 'cinema',
    label: 'Editorial Cinema',
    spec: {
      brightness: 102,
      contrast: 122,
      saturate: 112,
      sepia: 14,
      grayscale: 0,
      hueRotate: -6,
      blur: 0,
      duotoneColor: '#0EA5E9',
      duotoneOpacity: 0.16,
      vignette: 0.55,
      glow: 0.15,
      frameStyle: 'editorial',
      presetName: 'Editorial Cinema',
    },
  },
  {
    id: 'afrogold',
    label: 'Afro Gold HD',
    spec: {
      brightness: 108,
      contrast: 120,
      saturate: 128,
      sepia: 22,
      grayscale: 0,
      hueRotate: -4,
      blur: 0,
      duotoneColor: '#F59E0B',
      duotoneOpacity: 0.22,
      vignette: 0.36,
      glow: 0.28,
      frameStyle: 'editorial',
      presetName: 'Afro Gold HD',
    },
  },
  {
    id: 'prism',
    label: 'Prisma Studio',
    spec: {
      brightness: 114,
      contrast: 110,
      saturate: 125,
      sepia: 0,
      grayscale: 0,
      hueRotate: 14,
      blur: 0,
      duotoneColor: '#EC4899',
      duotoneOpacity: 0.2,
      vignette: 0.2,
      glow: 0.42,
      frameStyle: 'polaroid',
      presetName: 'Prisma Studio',
    },
  },
  {
    id: 'bw',
    label: 'P&B Fino',
    spec: {
      brightness: 106,
      contrast: 134,
      saturate: 0,
      sepia: 6,
      grayscale: 100,
      hueRotate: 0,
      blur: 0,
      duotoneColor: '#FFFFFF',
      duotoneOpacity: 0,
      vignette: 0.45,
      glow: 0.1,
      frameStyle: 'editorial',
      presetName: 'P&B Fino',
    },
  },
  {
    id: 'ecommerce',
    label: 'E-commerce Limpo',
    spec: {
      brightness: 118,
      contrast: 116,
      saturate: 128,
      sepia: 0,
      grayscale: 0,
      hueRotate: 0,
      blur: 0,
      duotoneColor: '#10B981',
      duotoneOpacity: 0.06,
      vignette: 0.08,
      glow: 0.15,
      frameStyle: 'none',
      presetName: 'E-commerce Limpo',
    },
  },
  {
    id: 'golden',
    label: 'Luz Dourada',
    spec: {
      brightness: 112,
      contrast: 115,
      saturate: 132,
      sepia: 26,
      grayscale: 0,
      hueRotate: -8,
      blur: 0,
      duotoneColor: '#F97316',
      duotoneOpacity: 0.18,
      vignette: 0.28,
      glow: 0.3,
      frameStyle: 'none',
      presetName: 'Luz Dourada',
    },
  },
  {
    id: 'vintage90',
    label: 'Vintage 90s',
    spec: {
      brightness: 104,
      contrast: 108,
      saturate: 92,
      sepia: 34,
      grayscale: 0,
      hueRotate: 6,
      blur: 0,
      duotoneColor: '#A855F7',
      duotoneOpacity: 0.12,
      vignette: 0.5,
      glow: 0.08,
      frameStyle: 'polaroid',
      presetName: 'Vintage 90s',
    },
  },
  {
    id: 'neuralcyan',
    label: 'Ciano Neural',
    spec: {
      brightness: 106,
      contrast: 124,
      saturate: 122,
      sepia: 0,
      grayscale: 0,
      hueRotate: -10,
      blur: 0,
      duotoneColor: '#22D3EE',
      duotoneOpacity: 0.24,
      vignette: 0.35,
      glow: 0.32,
      frameStyle: 'neon-border',
      presetName: 'Ciano Neural',
    },
  },
];

export const MODERN_VIDEO_PRESETS: Array<{ id: string; label: string; spec: Partial<VideoEditSpec> }> = [
  {
    id: 'ai',
    label: 'IA Blubeck',
    spec: {},
  },
  {
    id: 'reels',
    label: 'Reels 9:16',
    spec: {
      presetName: 'Reels 9:16',
      aspectRatio: '9:16',
      brightness: 108,
      contrast: 118,
      saturate: 128,
      sepia: 0,
      grayscale: 0,
      hueRotate: 0,
      playbackRate: 1.15,
      vignette: 0.22,
      tintColor: '#06B6D4',
      tintOpacity: 0.08,
    },
  },
  {
    id: 'cinema',
    label: 'Cinema Teal',
    spec: {
      presetName: 'Cinema Teal',
      aspectRatio: '16:9',
      brightness: 103,
      contrast: 126,
      saturate: 114,
      sepia: 12,
      grayscale: 0,
      hueRotate: -6,
      playbackRate: 1,
      vignette: 0.48,
      tintColor: '#0EA5E9',
      tintOpacity: 0.16,
    },
  },
  {
    id: 'afrogold',
    label: 'Afro Gold',
    spec: {
      presetName: 'Afro Gold Vídeo',
      brightness: 108,
      contrast: 120,
      saturate: 130,
      sepia: 20,
      grayscale: 0,
      hueRotate: -4,
      vignette: 0.32,
      tintColor: '#F59E0B',
      tintOpacity: 0.18,
    },
  },
  {
    id: 'vhs',
    label: 'VHS Retrô',
    spec: {
      presetName: 'VHS Retrô',
      brightness: 104,
      contrast: 110,
      saturate: 88,
      sepia: 36,
      grayscale: 0,
      hueRotate: 12,
      vignette: 0.55,
      tintColor: '#EC4899',
      tintOpacity: 0.12,
    },
  },
  {
    id: 'bw',
    label: 'P&B Dramático',
    spec: {
      presetName: 'P&B Dramático',
      brightness: 106,
      contrast: 134,
      saturate: 0,
      sepia: 4,
      grayscale: 100,
      hueRotate: 0,
      vignette: 0.45,
      tintColor: '#FFFFFF',
      tintOpacity: 0,
    },
  },
];

export const VectorArtCard: React.FC<{ art: VectorArtSpec }> = ({ art }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  const downloadSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `blubeck-arte-${Date.now()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPng = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const img = new Image();
    const svgBlob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 540;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, 960, 540);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `blubeck-arte-${Date.now()}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="mt-3 rounded-xl overflow-hidden border border-slate-700/80 bg-[#05080F]">
      <svg
        ref={svgRef}
        viewBox="0 0 640 360"
        className="w-full h-auto block"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="artBg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={art.bgStart} />
            <stop offset="100%" stopColor={art.bgEnd} />
          </linearGradient>
          <radialGradient id="artGlow" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor={art.accentColor} stopOpacity="0.38" />
            <stop offset="100%" stopColor={art.accentColor} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="640" height="360" fill="url(#artBg)" />
        <rect width="640" height="360" fill="url(#artGlow)" />

        {art.motif === 'neural' && (
          <g stroke={art.accentColor} strokeOpacity="0.45" strokeWidth="1.4" fill={art.secondaryColor}>
            <line x1="120" y1="110" x2="260" y2="170" />
            <line x1="260" y1="170" x2="410" y2="120" />
            <line x1="410" y1="120" x2="520" y2="200" />
            <line x1="260" y1="170" x2="340" y2="260" />
            <circle cx="120" cy="110" r="7" />
            <circle cx="260" cy="170" r="10" />
            <circle cx="410" cy="120" r="8" />
            <circle cx="520" cy="200" r="7" />
            <circle cx="340" cy="260" r="9" />
          </g>
        )}

        {art.motif === 'geometric' && (
          <g fill="none" stroke={art.accentColor} strokeOpacity="0.45" strokeWidth="2">
            <polygon points="320,40 460,180 320,320 180,180" />
            <circle cx="320" cy="180" r="85" stroke={art.secondaryColor} strokeOpacity="0.55" />
            <rect x="245" y="105" width="150" height="150" rx="18" />
          </g>
        )}

        {art.motif === 'waves' && (
          <g fill="none" stroke={art.accentColor} strokeWidth="2" strokeOpacity="0.5">
            <path d="M0 240 Q160 160 320 240 T640 240" />
            <path d="M0 270 Q160 190 320 270 T640 270" stroke={art.secondaryColor} />
            <path d="M0 210 Q160 130 320 210 T640 210" />
          </g>
        )}

        {art.motif === 'sunburst' && (
          <g stroke={art.accentColor} strokeOpacity="0.42" strokeWidth="1.5">
            <circle cx="320" cy="160" r="56" fill={art.secondaryColor} fillOpacity="0.25" />
            <circle cx="320" cy="160" r="96" fill="none" strokeDasharray="6 6" />
            <circle cx="320" cy="160" r="134" fill="none" />
          </g>
        )}

        <rect
          x="36"
          y="232"
          width="568"
          height="96"
          rx="12"
          fill="rgba(7,9,14,0.72)"
          stroke={art.accentColor}
          strokeOpacity="0.35"
        />
        <text x="58" y="272" fill="#FFFFFF" fontSize="24" fontWeight="700" fontFamily="sans-serif">
          {art.title.slice(0, 44)}
        </text>
        <text x="58" y="302" fill="#CBD5E1" fontSize="14" fontFamily="sans-serif">
          {art.subtitle.slice(0, 74)}
        </text>
      </svg>

      <div className="px-3 py-2 bg-[#0A0F18] border-t border-slate-800 flex items-center justify-between gap-2 text-xs">
        <span className="text-slate-400">Arte Vetorial Blubeck</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={downloadSvg}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            <Download className="w-3 h-3" />
            <span>SVG</span>
          </button>
          <button
            type="button"
            onClick={downloadPng}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold"
          >
            <Download className="w-3 h-3" />
            <span>PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const PhotoEditCard: React.FC<{
  sourceDataUrl: string;
  spec: PhotoEditSpec;
  onUseInChat?: (dataUrl: string, name: string) => void;
}> = ({ sourceDataUrl, spec, onUseInChat }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('ai');
  const [showSliders, setShowSliders] = useState(false);
  const [showTextBox, setShowTextBox] = useState(true);
  const [manualOverrides, setManualOverrides] = useState<Partial<PhotoEditSpec>>({});

  useEffect(() => {
    setSelectedPresetId('ai');
    setManualOverrides({});
  }, [spec]);

  const activeSpec: PhotoEditSpec = useMemo(() => {
    const preset = MODERN_PHOTO_PRESETS.find((p) => p.id === selectedPresetId);
    const withPreset =
      !preset || selectedPresetId === 'ai'
        ? spec
        : {
            ...spec,
            ...preset.spec,
          };
    return {
      ...withPreset,
      ...manualOverrides,
    };
  }, [selectedPresetId, spec, manualOverrides]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      const maxW = 960;
      const ratio = img.width > maxW ? maxW / img.width : 1;
      const imgW = Math.max(1, Math.round(img.width * ratio));
      const imgH = Math.max(1, Math.round(img.height * ratio));
      const frame: PhotoFrameStyle = activeSpec.frameStyle || 'none';
      const pad = frame === 'polaroid' ? 24 : frame === 'neon-border' || frame === 'editorial' ? 12 : 0;
      const bottomExtra = frame === 'polaroid' ? 54 : 0;

      canvas.width = imgW + pad * 2;
      canvas.height = imgH + pad * 2 + bottomExtra;

      if (frame === 'polaroid') {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else if (frame === 'neon-border') {
        ctx.fillStyle = '#050810';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else if (frame === 'editorial') {
        ctx.fillStyle = '#0B1120';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(pad, pad, imgW, imgH);
      ctx.clip();

      ctx.filter = `brightness(${activeSpec.brightness}%) contrast(${activeSpec.contrast}%) saturate(${activeSpec.saturate}%) sepia(${activeSpec.sepia}%) grayscale(${activeSpec.grayscale}%) hue-rotate(${activeSpec.hueRotate}deg) blur(${activeSpec.blur}px)`;
      ctx.drawImage(img, pad, pad, imgW, imgH);
      ctx.filter = 'none';

      const duotoneOpacity = Math.min(0.65, Math.max(0, activeSpec.duotoneOpacity ?? 0));
      if (activeSpec.duotoneColor && duotoneOpacity > 0) {
        ctx.globalAlpha = duotoneOpacity;
        ctx.globalCompositeOperation = 'soft-light';
        ctx.fillStyle = activeSpec.duotoneColor;
        ctx.fillRect(pad, pad, imgW, imgH);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }

      const glowStrength = Math.min(0.7, Math.max(0, activeSpec.glow ?? 0));
      if (glowStrength > 0) {
        const leak = ctx.createRadialGradient(
          pad + imgW * 0.2,
          pad + imgH * 0.18,
          10,
          pad + imgW * 0.2,
          pad + imgH * 0.18,
          Math.max(imgW, imgH) * 0.72
        );
        leak.addColorStop(0, `rgba(34, 211, 238, ${glowStrength * 0.65})`);
        leak.addColorStop(0.45, `rgba(236, 72, 153, ${glowStrength * 0.25})`);
        leak.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = leak;
        ctx.fillRect(pad, pad, imgW, imgH);
        ctx.globalCompositeOperation = 'source-over';
      }

      const vignetteStrength = Math.min(0.85, Math.max(0, activeSpec.vignette ?? 0));
      if (vignetteStrength > 0) {
        const vig = ctx.createRadialGradient(
          pad + imgW * 0.5,
          pad + imgH * 0.5,
          Math.min(imgW, imgH) * 0.28,
          pad + imgW * 0.5,
          pad + imgH * 0.5,
          Math.max(imgW, imgH) * 0.72
        );
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, `rgba(4,7,14,${vignetteStrength})`);
        ctx.fillStyle = vig;
        ctx.fillRect(pad, pad, imgW, imgH);
      }

      ctx.restore();

      if (frame === 'neon-border') {
        ctx.strokeStyle = activeSpec.duotoneColor || '#22D3EE';
        ctx.lineWidth = 3;
        ctx.strokeRect(pad - 2, pad - 2, imgW + 4, imgH + 4);
      } else if (frame === 'editorial') {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(pad - 1, pad - 1, imgW + 2, imgH + 2);
      }

      if (activeSpec.caption && activeSpec.caption.trim()) {
        if (frame === 'polaroid' && (!activeSpec.captionPosition || activeSpec.captionPosition === 'bottom')) {
          ctx.fillStyle = '#0F172A';
          ctx.font = '600 18px sans-serif';
          ctx.fillText(activeSpec.caption.slice(0, 70), pad + 6, pad + imgH + 35);
        } else {
          drawCanvasTextOverlay(ctx, {
            text: activeSpec.caption,
            x: pad,
            y: pad,
            width: imgW,
            height: imgH,
            position: activeSpec.captionPosition || 'bottom',
            color: activeSpec.captionColor || '#FFFFFF',
            bgStyle: activeSpec.captionBg || 'bar',
            fontSize: activeSpec.captionSize || 28,
          });
        }
      }
    };
    img.src = sourceDataUrl;
  }, [activeSpec, sourceDataUrl]);

  const handleDownload = (format: 'png' | 'jpeg') => {
    if (!canvasRef.current) return;
    const a = document.createElement('a');
    a.href = canvasRef.current.toDataURL(format === 'jpeg' ? 'image/jpeg' : 'image/png', 0.94);
    a.download = `blubeck-foto-editada-${Date.now()}.${format === 'jpeg' ? 'jpg' : 'png'}`;
    a.click();
  };

  return (
    <div className="mt-3 rounded-xl overflow-hidden border border-slate-700/80 bg-[#05080F]">
      <canvas ref={canvasRef} className="w-full h-auto block max-h-[410px] object-contain mx-auto" />

      <div className="px-3 py-2.5 bg-[#070B13] border-t border-slate-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-cyan-400">
            <Sparkles className="w-3 h-3" />
            <span>Editor de Foto · {activeSpec.presetName || 'Personalizado'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowTextBox((s) => !s)}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border transition-colors ${
                showTextBox
                  ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                  : 'bg-[#0E131D] border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <TypeIcon className="w-3 h-3" />
              <span>Texto na Foto</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSliders((s) => !s)}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border transition-colors ${
                showSliders
                  ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                  : 'bg-[#0E131D] border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>Filtros</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {MODERN_PHOTO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setSelectedPresetId(preset.id);
                setManualOverrides((prev) => ({
                  caption: prev.caption,
                  captionPosition: prev.captionPosition,
                  captionColor: prev.captionColor,
                  captionBg: prev.captionBg,
                  captionSize: prev.captionSize,
                }));
              }}
              className={`px-2 py-1 text-[11px] rounded-md border transition-colors ${
                selectedPresetId === preset.id
                  ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300 font-semibold'
                  : 'bg-[#0E131D] border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Dedicated Text Drawing Over Photo Section */}
        {showTextBox && (
          <div className="pt-2 border-t border-slate-800/80 space-y-2 text-[11px]">
            <label className="block space-y-1 text-slate-300">
              <span>Desenhar texto por cima da foto</span>
              <input
                type="text"
                maxLength={120}
                value={activeSpec.caption || ''}
                onChange={(e) =>
                  setManualOverrides((prev) => ({ ...prev, caption: e.target.value }))
                }
                placeholder="Digite o texto que deseja desenhar sobre a imagem..."
                className="w-full px-2.5 py-1.5 bg-[#0E131D] border border-slate-700 rounded text-slate-100 placeholder:text-slate-600"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="space-y-1 text-slate-300">
                <span>Posição</span>
                <select
                  value={activeSpec.captionPosition || 'bottom'}
                  onChange={(e) =>
                    setManualOverrides((prev) => ({
                      ...prev,
                      captionPosition: e.target.value as TextOverlayPosition,
                    }))
                  }
                  className="w-full px-2 py-1 bg-[#0E131D] border border-slate-700 rounded text-slate-100"
                >
                  <option value="top">Topo</option>
                  <option value="center">Centro</option>
                  <option value="bottom">Rodapé</option>
                </select>
              </label>

              <label className="space-y-1 text-slate-300">
                <span>Estilo do Fundo</span>
                <select
                  value={activeSpec.captionBg || 'bar'}
                  onChange={(e) =>
                    setManualOverrides((prev) => ({
                      ...prev,
                      captionBg: e.target.value as TextOverlayBgStyle,
                    }))
                  }
                  className="w-full px-2 py-1 bg-[#0E131D] border border-slate-700 rounded text-slate-100"
                >
                  <option value="bar">Faixa Escura</option>
                  <option value="pill">Etiqueta Central</option>
                  <option value="none">Sem Fundo (Contorno)</option>
                </select>
              </label>

              <label className="space-y-1 text-slate-300">
                <div className="flex justify-between">
                  <span>Tamanho</span>
                  <span className="font-mono text-cyan-300">{activeSpec.captionSize || 28}px</span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={56}
                  value={activeSpec.captionSize || 28}
                  onChange={(e) =>
                    setManualOverrides((prev) => ({
                      ...prev,
                      captionSize: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-cyan-500"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="text-slate-400">Cor do texto:</span>
              {TEXT_COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setManualOverrides((prev) => ({ ...prev, captionColor: hex }))}
                  aria-label={`Cor ${hex}`}
                  className={`w-5 h-5 rounded border ${
                    (activeSpec.captionColor || '#FFFFFF').toUpperCase() === hex
                      ? 'border-cyan-400 ring-2 ring-cyan-500/40'
                      : 'border-slate-600'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={activeSpec.captionColor || '#FFFFFF'}
                onChange={(e) =>
                  setManualOverrides((prev) => ({ ...prev, captionColor: e.target.value }))
                }
                title="Escolher outra cor"
                className="w-6 h-5 bg-transparent border-0 cursor-pointer"
              />
            </div>
          </div>
        )}

        {showSliders && (
          <div className="pt-2 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
            <label className="space-y-1 text-slate-300">
              <div className="flex justify-between">
                <span>Brilho</span>
                <span className="font-mono text-cyan-300">{activeSpec.brightness}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={170}
                value={activeSpec.brightness}
                onChange={(e) =>
                  setManualOverrides((prev) => ({ ...prev, brightness: Number(e.target.value) }))
                }
                className="w-full accent-cyan-500"
              />
            </label>

            <label className="space-y-1 text-slate-300">
              <div className="flex justify-between">
                <span>Contraste</span>
                <span className="font-mono text-cyan-300">{activeSpec.contrast}%</span>
              </div>
              <input
                type="range"
                min={60}
                max={170}
                value={activeSpec.contrast}
                onChange={(e) =>
                  setManualOverrides((prev) => ({ ...prev, contrast: Number(e.target.value) }))
                }
                className="w-full accent-cyan-500"
              />
            </label>

            <label className="space-y-1 text-slate-300">
              <div className="flex justify-between">
                <span>Saturação</span>
                <span className="font-mono text-cyan-300">{activeSpec.saturate}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                value={activeSpec.saturate}
                onChange={(e) =>
                  setManualOverrides((prev) => ({ ...prev, saturate: Number(e.target.value) }))
                }
                className="w-full accent-cyan-500"
              />
            </label>

            <label className="space-y-1 text-slate-300">
              <div className="flex justify-between">
                <span>Sépia / Retrô</span>
                <span className="font-mono text-cyan-300">{activeSpec.sepia}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={activeSpec.sepia}
                onChange={(e) =>
                  setManualOverrides((prev) => ({ ...prev, sepia: Number(e.target.value) }))
                }
                className="w-full accent-cyan-500"
              />
            </label>

            <label className="space-y-1 text-slate-300">
              <div className="flex justify-between">
                <span>Vinheta</span>
                <span className="font-mono text-cyan-300">
                  {Math.round((activeSpec.vignette ?? 0) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={85}
                value={Math.round((activeSpec.vignette ?? 0) * 100)}
                onChange={(e) =>
                  setManualOverrides((prev) => ({ ...prev, vignette: Number(e.target.value) / 100 }))
                }
                className="w-full accent-cyan-500"
              />
            </label>

            <label className="space-y-1 text-slate-300">
              <span>Moldura</span>
              <select
                value={activeSpec.frameStyle || 'none'}
                onChange={(e) =>
                  setManualOverrides((prev) => ({
                    ...prev,
                    frameStyle: e.target.value as PhotoFrameStyle,
                  }))
                }
                className="w-full px-2 py-1 bg-[#0E131D] border border-slate-700 rounded text-slate-100"
              >
                <option value="none">Sem Moldura</option>
                <option value="editorial">Editorial Escura</option>
                <option value="neon-border">Borda Neon</option>
                <option value="polaroid">Polaroid com Legenda</option>
              </select>
            </label>
          </div>
        )}
      </div>

      <div className="px-3 py-2 bg-[#0A0F18] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-400">Novo arquivo gerado para download</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {onUseInChat && canvasRef.current && (
            <button
              type="button"
              onClick={() => {
                if (!canvasRef.current) return;
                onUseInChat(
                  canvasRef.current.toDataURL('image/png'),
                  `blubeck-editada-${Date.now()}.png`
                );
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300"
            >
              <span>Continuar Editando</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => handleDownload('jpeg')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100"
          >
            <Download className="w-3 h-3" />
            <span>JPG</span>
          </button>
          <button
            type="button"
            onClick={() => handleDownload('png')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold"
          >
            <Download className="w-3 h-3" />
            <span>Baixar PNG HD</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const VideoEditCard: React.FC<{ sourceDataUrl: string; spec: VideoEditSpec }> = ({
  sourceDataUrl,
  spec,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('ai');
  const [manualOverrides, setManualOverrides] = useState<Partial<VideoEditSpec>>({});
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState('');

  useEffect(() => {
    setSelectedPresetId('ai');
    setManualOverrides({});
  }, [spec]);

  const activeSpec: VideoEditSpec = useMemo(() => {
    const preset = MODERN_VIDEO_PRESETS.find((p) => p.id === selectedPresetId);
    const merged = !preset || selectedPresetId === 'ai' ? spec : { ...spec, ...preset.spec };
    return {
      ...merged,
      ...manualOverrides,
    };
  }, [selectedPresetId, spec, manualOverrides]);

  const trimStart = Math.max(0, Math.min(activeSpec.trimStartSec || 0, Math.max(0, duration - 0.3)));
  const trimEnd =
    activeSpec.trimEndSec && activeSpec.trimEndSec > trimStart && duration > 0
      ? Math.min(duration, activeSpec.trimEndSec)
      : duration;

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.playbackRate = Math.min(2, Math.max(0.5, activeSpec.playbackRate || 1));
    vid.muted = Boolean(activeSpec.muteAudio);
  }, [activeSpec.playbackRate, activeSpec.muteAudio]);

  useEffect(() => {
    let rafId = 0;

    const drawFrame = () => {
      const vid = videoRef.current;
      const canvas = canvasRef.current;
      if (vid && canvas && vid.videoWidth > 0 && vid.videoHeight > 0) {
        const vw = vid.videoWidth;
        const vh = vid.videoHeight;

        let targetW = vw;
        let targetH = vh;
        const ar: VideoAspectRatio = activeSpec.aspectRatio || 'original';
        if (ar === '9:16') {
          targetW = Math.min(vw, Math.round((vh * 9) / 16));
          targetH = Math.round((targetW * 16) / 9);
        } else if (ar === '16:9') {
          targetH = Math.min(vh, Math.round((vw * 9) / 16));
          targetW = Math.round((targetH * 16) / 9);
        } else if (ar === '1:1') {
          const side = Math.min(vw, vh);
          targetW = side;
          targetH = side;
        }

        const scale = Math.min(1, 720 / Math.max(targetW, targetH));
        const outW = Math.max(2, Math.round(targetW * scale));
        const outH = Math.max(2, Math.round(targetH * scale));

        if (canvas.width !== outW || canvas.height !== outH) {
          canvas.width = outW;
          canvas.height = outH;
        }

        const sx = Math.max(0, Math.round((vw - targetW) / 2));
        const sy = Math.max(0, Math.round((vh - targetH) / 2));

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.filter = `brightness(${activeSpec.brightness}%) contrast(${activeSpec.contrast}%) saturate(${activeSpec.saturate}%) sepia(${activeSpec.sepia}%) grayscale(${activeSpec.grayscale}%) hue-rotate(${activeSpec.hueRotate}deg)`;
          ctx.drawImage(vid, sx, sy, targetW, targetH, 0, 0, outW, outH);
          ctx.filter = 'none';

          const tintOpacity = Math.min(0.5, Math.max(0, activeSpec.tintOpacity ?? 0));
          if (activeSpec.tintColor && tintOpacity > 0) {
            ctx.globalAlpha = tintOpacity;
            ctx.globalCompositeOperation = 'soft-light';
            ctx.fillStyle = activeSpec.tintColor;
            ctx.fillRect(0, 0, outW, outH);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;
          }

          const vigStrength = Math.min(0.85, Math.max(0, activeSpec.vignette ?? 0));
          if (vigStrength > 0) {
            const vig = ctx.createRadialGradient(
              outW * 0.5,
              outH * 0.5,
              Math.min(outW, outH) * 0.3,
              outW * 0.5,
              outH * 0.5,
              Math.max(outW, outH) * 0.72
            );
            vig.addColorStop(0, 'rgba(0,0,0,0)');
            vig.addColorStop(1, `rgba(4,7,14,${vigStrength})`);
            ctx.fillStyle = vig;
            ctx.fillRect(0, 0, outW, outH);
          }

          if (activeSpec.overlayTitle && activeSpec.overlayTitle.trim()) {
            drawCanvasTextOverlay(ctx, {
              text: activeSpec.overlayTitle,
              x: 0,
              y: 0,
              width: outW,
              height: outH,
              position: activeSpec.overlayPosition || 'bottom',
              color: activeSpec.overlayColor || '#FFFFFF',
              bgStyle: activeSpec.overlayBg || 'bar',
              fontSize: activeSpec.overlaySize || 24,
            });
          }
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [activeSpec]);

  const togglePlay = async () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      if (vid.currentTime < trimStart || (trimEnd > 0 && vid.currentTime >= trimEnd)) {
        vid.currentTime = trimStart;
      }
      try {
        await vid.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  };

  const handleExportWebm = async () => {
    const vid = videoRef.current;
    const canvas = canvasRef.current;
    if (!vid || !canvas || exporting) return;
    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      setExportNote('Seu navegador não suporta exportação direta por MediaRecorder.');
      return;
    }

    setExporting(true);
    setExportNote('Renderizando novo arquivo de vídeo...');

    try {
      vid.pause();
      vid.currentTime = trimStart;
      await new Promise<void>((resolve) => {
        const onSeeked = () => {
          vid.removeEventListener('seeked', onSeeked);
          resolve();
        };
        vid.addEventListener('seeked', onSeeked, { once: true });
        setTimeout(resolve, 400);
      });

      const canvasStream = canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

      const videoWithCapture = vid as HTMLVideoElement & { captureStream?: () => MediaStream };
      if (!activeSpec.muteAudio && typeof videoWithCapture.captureStream === 'function') {
        try {
          const audioStream = videoWithCapture.captureStream();
          audioStream.getAudioTracks().forEach((t) => tracks.push(t));
        } catch {
          // Ignore browser audio capture restriction
        }
      }

      const combinedStream = new MediaStream(tracks);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(combinedStream, { mimeType })
        : new MediaRecorder(combinedStream);

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
        };
      });

      recorder.start(150);
      vid.playbackRate = Math.min(2, Math.max(0.5, activeSpec.playbackRate || 1));
      vid.muted = Boolean(activeSpec.muteAudio);
      await vid.play();
      setIsPlaying(true);

      const effectiveEnd = trimEnd > trimStart ? trimEnd : Math.max(trimStart + 1, duration || 8);

      await new Promise<void>((resolve) => {
        const checkStop = () => {
          if (vid.ended || vid.currentTime >= effectiveEnd - 0.05) {
            vid.pause();
            setIsPlaying(false);
            resolve();
            return;
          }
          setTimeout(checkStop, 80);
        };
        checkStop();
      });

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }

      const blob = await donePromise;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `blubeck-video-editado-${Date.now()}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      setExportNote('Novo vídeo gerado e baixado (.webm)!');
    } catch {
      setExportNote('Não foi possível exportar este arquivo neste navegador.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="mt-3 rounded-xl overflow-hidden border border-slate-700/80 bg-[#05080F]">
      <video
        ref={videoRef}
        src={sourceDataUrl}
        playsInline
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration || 0;
          setDuration(d);
          if (trimStart > 0) {
            e.currentTarget.currentTime = trimStart;
          }
        }}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          setCurrentTime(t);
          if (!exporting && trimEnd > 0 && t >= trimEnd) {
            e.currentTarget.currentTime = trimStart;
          }
        }}
        onEnded={() => setIsPlaying(false)}
        className="hidden"
      />

      <div className="bg-black flex items-center justify-center">
        <canvas
          ref={canvasRef}
          onClick={() => void togglePlay()}
          className="max-h-[360px] w-auto max-w-full cursor-pointer block"
        />
      </div>

      {/* Transport bar */}
      <div className="px-3 py-2 bg-[#080D16] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void togglePlay()}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pausar' : 'Reproduzir'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setManualOverrides((prev) => ({ ...prev, muteAudio: !activeSpec.muteAudio }))
            }
            className="p-1.5 rounded bg-slate-800 text-slate-200 hover:text-white"
            title={activeSpec.muteAudio ? 'Ativar áudio' : 'Silenciar áudio'}
          >
            {activeSpec.muteAudio ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          <span className="text-[11px] font-mono text-slate-400">
            {currentTime.toFixed(1)}s / {(duration || 0).toFixed(1)}s
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowControls((v) => !v)}
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border border-slate-700 bg-[#0E131D] text-cyan-300"
        >
          <SlidersHorizontal className="w-3 h-3" />
          <span>{showControls ? 'Ocultar Controles' : 'Texto, Cortes & Filtros'}</span>
        </button>
      </div>

      {/* Presets & Editor Controls */}
      <div className="px-3 py-2.5 bg-[#070B13] border-t border-slate-800 space-y-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-mono text-cyan-400">
          <Film className="w-3 h-3" />
          <span>Editor de Vídeo · {activeSpec.presetName || 'Studio Vídeo'}</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {MODERN_VIDEO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setSelectedPresetId(preset.id);
                setManualOverrides((prev) => ({
                  overlayTitle: prev.overlayTitle,
                  overlayPosition: prev.overlayPosition,
                  overlayColor: prev.overlayColor,
                  overlayBg: prev.overlayBg,
                  overlaySize: prev.overlaySize,
                }));
              }}
              className={`px-2 py-1 text-[11px] rounded-md border transition-colors ${
                selectedPresetId === preset.id
                  ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300 font-semibold'
                  : 'bg-[#0E131D] border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {showControls && (
          <div className="pt-2 border-t border-slate-800/80 space-y-2.5 text-[11px]">
            <label className="block space-y-1 text-slate-300">
              <span>Desenhar texto por cima do vídeo</span>
              <input
                type="text"
                maxLength={100}
                value={activeSpec.overlayTitle || ''}
                onChange={(e) =>
                  setManualOverrides((prev) => ({ ...prev, overlayTitle: e.target.value }))
                }
                placeholder="Digite o texto ou chamada para aparecer no vídeo..."
                className="w-full px-2.5 py-1.5 bg-[#0E131D] border border-slate-700 rounded text-slate-100 placeholder:text-slate-600"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="space-y-1 text-slate-300">
                <span>Posição do Texto</span>
                <select
                  value={activeSpec.overlayPosition || 'bottom'}
                  onChange={(e) =>
                    setManualOverrides((prev) => ({
                      ...prev,
                      overlayPosition: e.target.value as TextOverlayPosition,
                    }))
                  }
                  className="w-full px-2 py-1 bg-[#0E131D] border border-slate-700 rounded text-slate-100"
                >
                  <option value="top">Topo</option>
                  <option value="center">Centro</option>
                  <option value="bottom">Rodapé</option>
                </select>
              </label>

              <label className="space-y-1 text-slate-300">
                <span>Estilo do Texto</span>
                <select
                  value={activeSpec.overlayBg || 'bar'}
                  onChange={(e) =>
                    setManualOverrides((prev) => ({
                      ...prev,
                      overlayBg: e.target.value as TextOverlayBgStyle,
                    }))
                  }
                  className="w-full px-2 py-1 bg-[#0E131D] border border-slate-700 rounded text-slate-100"
                >
                  <option value="bar">Faixa Escura</option>
                  <option value="pill">Etiqueta Central</option>
                  <option value="none">Sem Fundo (Contorno)</option>
                </select>
              </label>

              <label className="space-y-1 text-slate-300">
                <div className="flex justify-between">
                  <span>Tamanho Fonte</span>
                  <span className="font-mono text-cyan-300">{activeSpec.overlaySize || 24}px</span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={48}
                  value={activeSpec.overlaySize || 24}
                  onChange={(e) =>
                    setManualOverrides((prev) => ({
                      ...prev,
                      overlaySize: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-cyan-500"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-400">Cor do texto:</span>
              {TEXT_COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setManualOverrides((prev) => ({ ...prev, overlayColor: hex }))}
                  aria-label={`Cor ${hex}`}
                  className={`w-5 h-5 rounded border ${
                    (activeSpec.overlayColor || '#FFFFFF').toUpperCase() === hex
                      ? 'border-cyan-400 ring-2 ring-cyan-500/40'
                      : 'border-slate-600'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={activeSpec.overlayColor || '#FFFFFF'}
                onChange={(e) =>
                  setManualOverrides((prev) => ({ ...prev, overlayColor: e.target.value }))
                }
                title="Escolher outra cor"
                className="w-6 h-5 bg-transparent border-0 cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-slate-800/70">
              <label className="space-y-1 text-slate-300">
                <span>Proporção de Tela</span>
                <select
                  value={activeSpec.aspectRatio}
                  onChange={(e) =>
                    setManualOverrides((prev) => ({
                      ...prev,
                      aspectRatio: e.target.value as VideoAspectRatio,
                    }))
                  }
                  className="w-full px-2 py-1 bg-[#0E131D] border border-slate-700 rounded text-slate-100"
                >
                  <option value="original">Original</option>
                  <option value="9:16">Reels / TikTok (9:16)</option>
                  <option value="16:9">YouTube / Paisagem (16:9)</option>
                  <option value="1:1">Feed Quadrado (1:1)</option>
                </select>
              </label>

              <label className="space-y-1 text-slate-300">
                <span>Velocidade</span>
                <select
                  value={String(activeSpec.playbackRate)}
                  onChange={(e) =>
                    setManualOverrides((prev) => ({
                      ...prev,
                      playbackRate: Number(e.target.value),
                    }))
                  }
                  className="w-full px-2 py-1 bg-[#0E131D] border border-slate-700 rounded text-slate-100"
                >
                  <option value="0.5">0.5x (Slow-Mo Forte)</option>
                  <option value="0.75">0.75x (Slow-Mo Suave)</option>
                  <option value="1">1.0x (Normal)</option>
                  <option value="1.15">1.15x (Dinâmico)</option>
                  <option value="1.25">1.25x (Ágil)</option>
                  <option value="1.5">1.5x (Rápido)</option>
                  <option value="2">2.0x (Turbo)</option>
                </select>
              </label>

              {duration > 0 && (
                <>
                  <label className="space-y-1 text-slate-300">
                    <div className="flex justify-between">
                      <span>Corte Início</span>
                      <span className="font-mono text-cyan-300">{trimStart.toFixed(1)}s</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0.5, duration - 0.5)}
                      step={0.1}
                      value={trimStart}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setManualOverrides((prev) => ({ ...prev, trimStartSec: val }));
                        if (videoRef.current) videoRef.current.currentTime = val;
                      }}
                      className="w-full accent-cyan-500"
                    />
                  </label>

                  <label className="space-y-1 text-slate-300">
                    <div className="flex justify-between">
                      <span>Corte Final</span>
                      <span className="font-mono text-cyan-300">{trimEnd.toFixed(1)}s</span>
                    </div>
                    <input
                      type="range"
                      min={Math.min(duration, trimStart + 0.5)}
                      max={duration}
                      step={0.1}
                      value={trimEnd}
                      onChange={(e) =>
                        setManualOverrides((prev) => ({ ...prev, trimEndSec: Number(e.target.value) }))
                      }
                      className="w-full accent-cyan-500"
                    />
                  </label>
                </>
              )}

              <label className="space-y-1 text-slate-300">
                <div className="flex justify-between">
                  <span>Brilho</span>
                  <span className="font-mono text-cyan-300">{activeSpec.brightness}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={170}
                  value={activeSpec.brightness}
                  onChange={(e) =>
                    setManualOverrides((prev) => ({ ...prev, brightness: Number(e.target.value) }))
                  }
                  className="w-full accent-cyan-500"
                />
              </label>

              <label className="space-y-1 text-slate-300">
                <div className="flex justify-between">
                  <span>Contraste</span>
                  <span className="font-mono text-cyan-300">{activeSpec.contrast}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={170}
                  value={activeSpec.contrast}
                  onChange={(e) =>
                    setManualOverrides((prev) => ({ ...prev, contrast: Number(e.target.value) }))
                  }
                  className="w-full accent-cyan-500"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      <div className="px-3 py-2 bg-[#0A0F18] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-400">
          {exportNote || 'Novo vídeo gerado com texto e filtros para baixar'}
        </span>
        <button
          type="button"
          disabled={exporting}
          onClick={() => void handleExportWebm()}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold disabled:opacity-50"
        >
          <Download className="w-3 h-3" />
          <span>{exporting ? 'Gerando Vídeo...' : 'Gerar e Baixar Vídeo (.webm)'}</span>
        </button>
      </div>
    </div>
  );
};

export const GeneratedLinkCard: React.FC<{
  link: GeneratedLinkInfo;
  linkDownloadBlocked?: boolean;
  onBlockedDownload?: () => void;
}> = ({ link, linkDownloadBlocked = false, onBlockedDownload }) => {
  const [copied, setCopied] = useState<'url' | 'email' | 'pass' | null>(null);
  const [showInlinePreview, setShowInlinePreview] = useState(false);
  const fullUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${link.urlPath}` : link.urlPath;
  const isBlocked = Boolean(linkDownloadBlocked || link.downloadBlocked);
  const previewSrc = link.previewPath || link.urlPath;

  const copyValue = (kind: 'url' | 'email' | 'pass', value: string) => {
    if (kind === 'url' && isBlocked) {
      onBlockedDownload?.();
      return;
    }
    void navigator.clipboard.writeText(value);
    setCopied(kind);
    setTimeout(() => setCopied(null), 1600);
  };

  return (
    <div className="mt-3 p-3.5 rounded-xl bg-[#0A0F18] border border-cyan-500/40 space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-cyan-400">
        <span>{link.kindLabel}</span>
        {link.subdomain && (
          <span className="inline-flex items-center gap-1 text-emerald-400">
            <Globe className="w-3 h-3" />
            <span>{link.subdomain}.blubeck.app</span>
          </span>
        )}
      </div>
      <div className="text-sm font-semibold text-white">{link.title}</div>
      <div className="text-xs font-mono text-slate-300 truncate bg-[#07090E] px-2.5 py-1.5 rounded border border-slate-800">
        {isBlocked
          ? 'Link externo bloqueado na degustação (2h) — clique em "Ver no Preview" abaixo'
          : fullUrl}
      </div>

      {link.defaultManagerAccess && (
        <div className="p-2.5 rounded-lg bg-emerald-950/25 border border-emerald-500/35 space-y-1.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
            <KeyRound className="w-3.5 h-3.5" />
            <span>Login Padrão de Gerenciamento (dentro do link)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-mono">
            <div className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#07090E] border border-slate-800">
              <span className="truncate text-cyan-300">{link.defaultManagerAccess.email}</span>
              <button
                type="button"
                onClick={() => copyValue('email', link.defaultManagerAccess!.email)}
                className="text-slate-400 hover:text-white shrink-0"
              >
                {copied === 'email' ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#07090E] border border-slate-800">
              <span className="truncate text-emerald-300">
                Senha: {link.defaultManagerAccess.passcode}
              </span>
              <button
                type="button"
                onClick={() => copyValue('pass', link.defaultManagerAccess!.passcode)}
                className="text-slate-400 hover:text-white shrink-0"
              >
                {copied === 'pass' ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
            <Bot className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>
              Robozinho IA e painel de operações já ativos na tela principal. Também aceita usuário{' '}
              <span className="font-mono text-amber-300">master</span> com sua Senha Master.
            </span>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setShowInlinePreview((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{showInlinePreview ? 'Ocultar Preview' : 'Ver no Preview'}</span>
        </button>

        {isBlocked ? (
          <>
            <button
              type="button"
              onClick={() => onBlockedDownload?.()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Baixar / Abrir Link (Bloqueado 2h)</span>
            </button>
            <button
              type="button"
              onClick={() => onBlockedDownload?.()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>Copiar Link</span>
            </button>
          </>
        ) : (
          <>
            <a
              href={link.urlPath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 border border-cyan-500/50 text-cyan-300 hover:bg-slate-700"
            >
              <span>Abrir Link Principal</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href={`${link.urlPath}?painel=1`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400"
            >
              <span>Dashboard de Controle</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => copyValue('url', fullUrl)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-slate-100 hover:bg-slate-700"
            >
              {copied === 'url' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied === 'url' ? 'Link Copiado' : 'Copiar Link'}</span>
            </button>
          </>
        )}
      </div>

      {showInlinePreview && (
        <div className="mt-2 rounded-lg overflow-hidden border border-cyan-500/40 bg-[#05070B]">
          <div className="px-3 py-1.5 bg-[#07090E] border-b border-slate-800 flex items-center justify-between text-[11px] font-mono text-cyan-300">
            <span>
              Preview no App · {link.subdomain ? `${link.subdomain}.blubeck.app` : link.title}
            </span>
            {isBlocked && (
              <span className="text-amber-300">Degustação 2h (somente prévia)</span>
            )}
          </div>
          <iframe
            title={`Preview ${link.title}`}
            src={previewSrc}
            className="w-full h-[460px] border-0 bg-[#07090E]"
          />
        </div>
      )}
    </div>
  );
};
