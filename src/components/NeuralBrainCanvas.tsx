import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

interface NeuralBrainCanvasProps {
  activityBoost?: boolean;
  compact?: boolean;
  transparentBg?: boolean;
  floatDrift?: boolean;
}

interface NeuronNode {
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  energy: number;
}

interface SynapticEdge {
  from: number;
  to: number;
  ctrlOffsetX: number;
  ctrlOffsetY: number;
}

interface Impulse {
  edgeIdx: number;
  t: number;
  speed: number;
  hue: 'cyan' | 'cobalt';
}

const BRAIN_OUTLINE: Array<[number, number]> = [
  [-0.78, 0.14],
  [-0.84, -0.05],
  [-0.8, -0.28],
  [-0.68, -0.48],
  [-0.48, -0.64],
  [-0.22, -0.73],
  [0.08, -0.75],
  [0.36, -0.68],
  [0.6, -0.52],
  [0.77, -0.3],
  [0.84, -0.06],
  [0.82, 0.17],
  [0.68, 0.34],
  [0.52, 0.38],
  [0.58, 0.54],
  [0.44, 0.67],
  [0.24, 0.66],
  [0.14, 0.52],
  [0.08, 0.78],
  [-0.07, 0.8],
  [-0.1, 0.44],
  [-0.28, 0.38],
  [-0.5, 0.36],
  [-0.68, 0.28],
];

function pointInPolygon(px: number, py: number, poly: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export const NeuralBrainCanvas: React.FC<NeuralBrainCanvasProps> = ({
  activityBoost = false,
  compact = false,
  transparentBg = false,
  floatDrift = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boostRef = useRef<boolean>(activityBoost);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  useEffect(() => {
    boostRef.current = activityBoost;
  }, [activityBoost]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animFrame = 0;
    let width = 0;
    let height = 0;

    // Maximum density neural network inside brain contour
    const nodes: NeuronNode[] = [];
    const targetCount = compact ? 80 : 185;
    let attempts = 0;
    while (nodes.length < targetCount && attempts < 5500) {
      attempts++;
      const nx = Math.random() * 1.72 - 0.86;
      const ny = Math.random() * 1.6 - 0.8;
      if (!pointInPolygon(nx * 1.06, ny * 1.06, BRAIN_OUTLINE)) continue;
      const tooClose = nodes.some(
        (n) => Math.hypot(n.baseX - nx, n.baseY - ny) < (compact ? 0.1 : 0.072)
      );
      if (tooClose) continue;

      const angle = Math.random() * Math.PI * 2;
      const speed = 0.0011 + Math.random() * 0.0018;
      nodes.push({
        baseX: nx,
        baseY: ny,
        x: nx,
        y: ny,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: compact ? 2 + Math.random() * 1.8 : 2.3 + Math.random() * 2.5,
        phase: Math.random() * Math.PI * 2,
        energy: 0.25 + Math.random() * 0.5,
      });
    }

    const edges: SynapticEdge[] = [];
    for (let i = 0; i < nodes.length; i++) {
      const neighbors: Array<{ idx: number; dist: number }> = [];
      for (let j = 0; j < nodes.length; j++) {
        if (i === j) continue;
        const d = Math.hypot(nodes[i].baseX - nodes[j].baseX, nodes[i].baseY - nodes[j].baseY);
        if (d < (compact ? 0.36 : 0.26)) {
          neighbors.push({ idx: j, dist: d });
        }
      }
      neighbors.sort((a, b) => a.dist - b.dist);
      const maxLinks = compact ? 3 : 4;
      for (let k = 0; k < Math.min(maxLinks, neighbors.length); k++) {
        const target = neighbors[k].idx;
        if (i < target) {
          edges.push({
            from: i,
            to: target,
            ctrlOffsetX: (Math.random() - 0.5) * 0.07,
            ctrlOffsetY: (Math.random() - 0.5) * 0.07,
          });
        }
      }
    }

    const impulses: Impulse[] = [];
    const maxImpulses = compact ? 34 : 90;
    for (let i = 0; i < maxImpulses && edges.length > 0; i++) {
      impulses.push({
        edgeIdx: Math.floor(Math.random() * edges.length),
        t: Math.random(),
        speed: 0.012 + Math.random() * 0.02,
        hue: Math.random() > 0.28 ? 'cyan' : 'cobalt',
      });
    }

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    let tick = 0;
    const render = () => {
      const isBoosted = boostRef.current;
      tick += isBoosted ? 0.032 : 0.018;
      ctx.clearRect(0, 0, width, height);

      const driftAmpX = prefersReduced ? 0 : floatDrift ? width * 0.08 : width * 0.018;
      const driftAmpY = prefersReduced ? 0 : floatDrift ? height * 0.08 : height * 0.022;
      const cx = width * 0.5 + Math.sin(tick * 0.42) * driftAmpX;
      const cy = height * 0.5 + Math.cos(tick * 0.34) * driftAmpY;
      const scale = Math.min(width, height) * (compact ? 0.45 : floatDrift ? 0.43 : 0.47);

      const toScreenX = (nx: number) => cx + nx * scale;
      const toScreenY = (ny: number) => cy + ny * scale;

      if (!transparentBg) {
        const bgGrad = ctx.createRadialGradient(cx, cy, scale * 0.08, cx, cy, scale * 1.18);
        bgGrad.addColorStop(0, isBoosted ? 'rgba(6, 182, 212, 0.26)' : 'rgba(6, 182, 212, 0.14)');
        bgGrad.addColorStop(0.55, isBoosted ? 'rgba(37, 99, 235, 0.12)' : 'rgba(37, 99, 235, 0.06)');
        bgGrad.addColorStop(1, 'rgba(7, 9, 14, 0)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Anatomical 3D Brain Outer Contour + Luminous Rim
      ctx.save();
      ctx.beginPath();
      BRAIN_OUTLINE.forEach(([px, py], idx) => {
        const sx = toScreenX(px);
        const sy = toScreenY(py);
        if (idx === 0) ctx.moveTo(sx, sy);
        else {
          const prev = BRAIN_OUTLINE[idx - 1];
          const midX = toScreenX((prev[0] + px) / 2);
          const midY = toScreenY((prev[1] + py) / 2);
          ctx.quadraticCurveTo(toScreenX(prev[0]), toScreenY(prev[1]), midX, midY);
        }
      });
      ctx.closePath();

      const cortexGrad = ctx.createRadialGradient(
        cx - scale * 0.16,
        cy - scale * 0.18,
        scale * 0.08,
        cx,
        cy,
        scale * 0.96
      );
      if (isBoosted) {
        cortexGrad.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
        cortexGrad.addColorStop(0.5, 'rgba(14, 116, 144, 0.92)');
        cortexGrad.addColorStop(1, 'rgba(8, 34, 62, 0.98)');
      } else {
        cortexGrad.addColorStop(0, 'rgba(34, 211, 238, 0.46)');
        cortexGrad.addColorStop(0.55, 'rgba(12, 74, 110, 0.88)');
        cortexGrad.addColorStop(1, 'rgba(7, 24, 46, 0.96)');
      }
      ctx.fillStyle = cortexGrad;
      ctx.fill();

      ctx.save();
      ctx.shadowColor = isBoosted ? 'rgba(34, 211, 238, 0.95)' : 'rgba(56, 189, 248, 0.85)';
      ctx.shadowBlur = compact ? 14 : 20;
      ctx.lineWidth = isBoosted ? 2.8 : compact ? 2.4 : 2.2;
      ctx.strokeStyle = isBoosted ? 'rgba(165, 243, 252, 0.98)' : 'rgba(103, 232, 249, 0.92)';
      ctx.stroke();
      ctx.restore();

      // Realistic Cerebellum lobe + folia striations (lower right posterior)
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(
        toScreenX(0.38),
        toScreenY(0.51),
        scale * 0.23,
        scale * 0.16,
        -0.18,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = 'rgba(12, 74, 110, 0.9)';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.75)';
      ctx.stroke();
      for (let f = -2; f <= 2; f++) {
        ctx.beginPath();
        const fy = 0.51 + f * 0.045;
        ctx.moveTo(toScreenX(0.19), toScreenY(fy + 0.02));
        ctx.quadraticCurveTo(toScreenX(0.38), toScreenY(fy - 0.02), toScreenX(0.56), toScreenY(fy + 0.01));
        ctx.strokeStyle = 'rgba(165, 243, 252, 0.48)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();

      // Brainstem contour (bottom center)
      ctx.beginPath();
      ctx.moveTo(toScreenX(-0.08), toScreenY(0.45));
      ctx.quadraticCurveTo(toScreenX(-0.09), toScreenY(0.64), toScreenX(-0.05), toScreenY(0.79));
      ctx.lineTo(toScreenX(0.08), toScreenY(0.77));
      ctx.quadraticCurveTo(toScreenX(0.11), toScreenY(0.61), toScreenX(0.14), toScreenY(0.48));
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.8)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Realistic Cortical Gyri & Sulci Folds across frontal, parietal, temporal & occipital lobes
      const gyriCurves: Array<[number, number, number, number, number, number]> = [
        [-0.64, -0.22, -0.46, -0.34, -0.32, -0.18],
        [-0.56, -0.44, -0.36, -0.56, -0.16, -0.44],
        [-0.36, -0.62, -0.12, -0.68, 0.12, -0.58],
        [-0.14, -0.46, 0.06, -0.54, 0.28, -0.42],
        [0.14, -0.62, 0.38, -0.58, 0.58, -0.38],
        [0.34, -0.44, 0.56, -0.34, 0.72, -0.14],
        [-0.72, -0.02, -0.48, -0.08, -0.26, 0.06],
        [-0.44, -0.22, -0.18, -0.16, 0.04, -0.28],
        [-0.08, -0.32, 0.12, -0.14, 0.34, -0.22],
        [0.24, -0.22, 0.48, -0.14, 0.68, 0.04],
        [-0.62, 0.18, -0.36, 0.14, -0.14, 0.24],
        [-0.22, 0.04, 0.02, 0.14, 0.26, 0.08],
        [0.18, 0.14, 0.42, 0.18, 0.68, 0.22],
        [-0.08, -0.71, -0.04, -0.32, -0.06, 0.08],
      ];
      gyriCurves.forEach(([x1, y1, cx1, cy1, x2, y2]) => {
        // Dark sulcus groove shadow
        ctx.beginPath();
        ctx.moveTo(toScreenX(x1), toScreenY(y1 + 0.015));
        ctx.quadraticCurveTo(toScreenX(cx1), toScreenY(cy1 + 0.015), toScreenX(x2), toScreenY(y2 + 0.015));
        ctx.strokeStyle = 'rgba(2, 16, 32, 0.75)';
        ctx.lineWidth = compact ? 2.4 : 3.2;
        ctx.stroke();

        // Luminous cortical ridge highlight
        ctx.beginPath();
        ctx.moveTo(toScreenX(x1), toScreenY(y1));
        ctx.quadraticCurveTo(toScreenX(cx1), toScreenY(cy1), toScreenX(x2), toScreenY(y2));
        ctx.strokeStyle = isBoosted ? 'rgba(186, 230, 253, 0.75)' : 'rgba(125, 211, 252, 0.56)';
        ctx.lineWidth = compact ? 1.3 : 1.7;
        ctx.stroke();
      });
      ctx.restore();

      if (!prefersReduced) {
        const speedMult = isBoosted ? 2.65 : 1.35;
        const maxDrift = isBoosted ? 0.11 : 0.07;
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          n.x += n.vx * speedMult;
          n.y += n.vy * speedMult;

          const dxBase = n.x - n.baseX;
          const dyBase = n.y - n.baseY;
          if (
            Math.hypot(dxBase, dyBase) > maxDrift ||
            !pointInPolygon(n.x * 1.05, n.y * 1.05, BRAIN_OUTLINE)
          ) {
            n.vx = -dxBase * 0.036 + (Math.random() - 0.5) * 0.0009;
            n.vy = -dyBase * 0.036 + (Math.random() - 0.5) * 0.0009;
          }

          if (pointerRef.current.active) {
            const sx = toScreenX(n.x);
            const sy = toScreenY(n.y);
            const distCursor = Math.hypot(sx - pointerRef.current.x, sy - pointerRef.current.y);
            if (distCursor < scale * 0.34) {
              n.energy = Math.min(1, n.energy + 0.055);
            }
          }
          if (isBoosted && Math.random() < 0.015) {
            n.energy = Math.min(1, n.energy + 0.45);
          }
          n.energy = Math.max(isBoosted ? 0.28 : 0.14, n.energy * 0.968);
        }
      }

      // Synaptic axons
      for (let i = 0; i < edges.length; i++) {
        const edge = edges[i];
        const a = nodes[edge.from];
        const b = nodes[edge.to];
        const ax = toScreenX(a.x);
        const ay = toScreenY(a.y);
        const bx = toScreenX(b.x);
        const by = toScreenY(b.y);
        const mx = (ax + bx) * 0.5 + edge.ctrlOffsetX * scale;
        const my = (ay + by) * 0.5 + edge.ctrlOffsetY * scale;

        const activeEnergy = Math.max(a.energy, b.energy);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(mx, my, bx, by);
        ctx.strokeStyle = `rgba(103, 232, 249, ${(isBoosted ? 0.28 : 0.2) + activeEnergy * (isBoosted ? 0.55 : 0.45)})`;
        ctx.lineWidth = (isBoosted ? 1.2 : 1.0) + activeEnergy * 1.1;
        ctx.stroke();
      }

      // Synaptic impulses operating continuously inside the brain
      const activeImpulseCount = isBoosted ? impulses.length : Math.floor(impulses.length * 0.78);
      if (edges.length > 0) {
        for (let i = 0; i < activeImpulseCount; i++) {
          const imp = impulses[i];
          if (!prefersReduced) {
            imp.t += imp.speed * (isBoosted ? 2.2 : 1.25);
            if (imp.t >= 1) {
              const finishedEdge = edges[imp.edgeIdx];
              nodes[finishedEdge.to].energy = 1;
              imp.edgeIdx = Math.floor(Math.random() * edges.length);
              imp.t = 0;
            }
          }

          const edge = edges[imp.edgeIdx];
          const a = nodes[edge.from];
          const b = nodes[edge.to];
          const ax = toScreenX(a.x);
          const ay = toScreenY(a.y);
          const bx = toScreenX(b.x);
          const by = toScreenY(b.y);
          const mx = (ax + bx) * 0.5 + edge.ctrlOffsetX * scale;
          const my = (ay + by) * 0.5 + edge.ctrlOffsetY * scale;

          const u = 1 - imp.t;
          const px = u * u * ax + 2 * u * imp.t * mx + imp.t * imp.t * bx;
          const py = u * u * ay + 2 * u * imp.t * my + imp.t * imp.t * by;

          const glowRadius = compact ? (isBoosted ? 7.5 : 6) : (isBoosted ? 11.5 : 9.5);
          const glow = ctx.createRadialGradient(px, py, 0.5, px, py, glowRadius);
          if (imp.hue === 'cyan') {
            glow.addColorStop(0, 'rgba(165, 243, 252, 1)');
            glow.addColorStop(0.45, 'rgba(34, 211, 238, 0.65)');
            glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
          } else {
            glow.addColorStop(0, 'rgba(191, 219, 254, 0.98)');
            glow.addColorStop(0.45, 'rgba(59, 130, 246, 0.65)');
            glow.addColorStop(1, 'rgba(59, 130, 246, 0)');
          }

          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(px, py, glowRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Moving neuron somas
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const sx = toScreenX(n.x);
        const sy = toScreenY(n.y);
        const pulse = 0.5 + 0.5 * Math.sin(tick * 2.8 + n.phase);
        const intensity = Math.min(1, n.energy + pulse * (isBoosted ? 0.42 : 0.3));

        const halo = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, n.radius * (isBoosted ? 4.2 : 3.5));
        halo.addColorStop(0, `rgba(34, 211, 238, ${0.4 + intensity * 0.48})`);
        halo.addColorStop(1, 'rgba(34, 211, 238, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(sx, sy, n.radius * (isBoosted ? 4.2 : 3.5), 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(sx, sy, n.radius * (0.9 + intensity * 0.32), 0, Math.PI * 2);
        ctx.fillStyle = intensity > 0.6 ? '#ECFEFF' : '#38BDF8';
        ctx.fill();
      }

      animFrame = requestAnimationFrame(render);
    };

    animFrame = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animFrame);
      window.removeEventListener('resize', handleResize);
    };
  }, [compact, transparentBg, floatDrift]);

  return (
    <div
      className={
        transparentBg
          ? 'relative w-full h-full overflow-hidden'
          : 'relative w-full h-full overflow-hidden rounded-xl border border-slate-800/80 bg-[#0A0F18]'
      }
    >
      <canvas
        ref={canvasRef}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          pointerRef.current = {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            active: true,
          };
        }}
        onMouseLeave={() => {
          pointerRef.current.active = false;
        }}
        className="w-full h-full block cursor-crosshair"
      />
    </div>
  );
};

interface BrainProcessingStageProps {
  label?: string;
  sublabel?: string;
  heightClass?: string;
}

export const BrainProcessingStage: React.FC<BrainProcessingStageProps> = ({
  label = 'Processando na rede neural Blubeck...',
  sublabel = 'Neurônios e sinapses processando sua solicitação',
}) => {
  const overlay = (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 bg-[#05070B]/88 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-8"
    >
      <div className="w-full max-w-2xl flex flex-col items-center justify-center gap-4">
        <div className="w-full h-[52vh] min-h-[280px] max-h-[520px]">
          <NeuralBrainCanvas activityBoost transparentBg floatDrift />
        </div>
        <div className="text-center space-y-1 px-4">
          <div className="text-sm font-semibold text-cyan-300">{label}</div>
          <div className="text-xs font-mono text-slate-400">{sublabel}</div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(overlay, document.body);
  }
  return overlay;
};

export const FloatingRoamingBrain: React.FC = () => {
  const floaterRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = floaterRef.current;
    if (!el || typeof window === 'undefined') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      el.style.transform = 'translate3d(24px, 84px, 0)';
      return;
    }

    let rafId = 0;
    let x = Math.max(24, window.innerWidth * 0.14);
    let y = Math.max(84, window.innerHeight * 0.22);
    // Slow organic wandering velocity (pixels per frame)
    let vx = 0.42;
    let vy = 0.31;
    let phase = 0;

    const step = () => {
      phase += 0.008;
      const boxW = el.offsetWidth || 180;
      const boxH = el.offsetHeight || 180;
      const maxX = Math.max(20, window.innerWidth - boxW - 16);
      const maxY = Math.max(76, window.innerHeight - boxH - 16);

      x += vx + Math.sin(phase * 0.7) * 0.14;
      y += vy + Math.cos(phase * 0.55) * 0.14;

      if (x <= 12) {
        x = 12;
        vx = Math.abs(vx);
      } else if (x >= maxX) {
        x = maxX;
        vx = -Math.abs(vx);
      }

      if (y <= 68) {
        y = 68;
        vy = Math.abs(vy);
      } else if (y >= maxY) {
        y = maxY;
        vy = -Math.abs(vy);
      }

      const tilt = Math.sin(phase) * 4;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const node = (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-30 pointer-events-none overflow-hidden select-none"
    >
      <div
        ref={floaterRef}
        className="w-44 h-44 sm:w-56 sm:h-56 opacity-95 drop-shadow-[0_0_28px_rgba(34,211,238,0.62)] will-change-transform"
      >
        <NeuralBrainCanvas compact transparentBg />
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(node, document.body);
  }
  return node;
};
