import { useEffect, useRef } from 'react';

interface LoginIntroAnimationProps {
  onRevealStart: () => void;
  onComplete: () => void;
}

interface ConvergeOrb {
  angle: number;
  startDist: number;
  spin: number;
  size: number;
  layer: 0 | 1 | 2;
  color: [number, number, number];
  delay: number;
  hollow: boolean;
}

interface BurstDot {
  vx: number;
  vy: number;
  drag: number;
  burstX: number;
  burstY: number;
  targetX: number;
  targetY: number;
  size: number;
  color: [number, number, number];
  twinkleOffset: number;
  settleDelay: number;
}

interface TriangleShard {
  vx: number;
  vy: number;
  drag: number;
  burstX: number;
  burstY: number;
  targetX: number;
  targetY: number;
  size: number;
  angle: number;
  rotSpeed: number;
  color: [number, number, number];
  filled: boolean;
  settleDelay: number;
  returnToFrame: boolean;
}

const MONO_COLORS: [number, number, number][] = [
  [250, 250, 250], // Pure White
  [200, 200, 205], // Silver Gray
  [145, 145, 152], // Mid Gray
];

const WHITE_COLOR: [number, number, number] = [255, 255, 255];

const PHASE_CONVERGE_END = 1150;
const PHASE_BURST_END = 1880;
const PHASE_ASSEMBLE_END = 2880;
const TOTAL_DURATION = 3350;

function easeInCubic(t: number): number {
  return t * t * t;
}

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function drawTriangle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  filled: boolean,
  color: [number, number, number],
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, -size * 1.15);
  ctx.lineTo(size * 0.95, size * 0.78);
  ctx.lineTo(-size * 0.95, size * 0.78);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha.toFixed(3)})`;
    ctx.fill();
  } else {
    ctx.strokeStyle = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = Math.max(1.2, size * 0.22);
    ctx.stroke();
  }
  ctx.restore();
}

function sampleCardSilhouetteTargets(
  count: number,
  width: number,
  height: number
): { x: number; y: number; color: [number, number, number] }[] {
  const cx = width / 2;
  const cy = height / 2;

  const cardW = Math.min(448, Math.max(296, width - 36));
  const cardH = Math.min(460, Math.max(380, height * 0.62));
  const left = cx - cardW / 2;
  const right = cx + cardW / 2;
  const top = cy - cardH / 2 + 24;
  const bottom = cy + cardH / 2 + 24;

  const targets: { x: number; y: number; color: [number, number, number] }[] = [];

  for (let i = 0; i < count; i++) {
    const r = i / count;

    if (r < 0.56) {
      const p = r / 0.56;
      const perim = (cardW + cardH) * 2;
      let d = p * perim;
      let x = left;
      let y = top;
      let color: [number, number, number] = MONO_COLORS[0];

      if (d < cardW) {
        x = left + d;
        y = top;
        color = d < cardW / 3 ? MONO_COLORS[0] : d < (cardW * 2) / 3 ? MONO_COLORS[1] : MONO_COLORS[2];
      } else if (d < cardW + cardH) {
        d -= cardW;
        x = right;
        y = top + d;
        color = MONO_COLORS[2];
      } else if (d < cardW * 2 + cardH) {
        d -= cardW + cardH;
        x = right - d;
        y = bottom;
        color = d < cardW / 2 ? MONO_COLORS[2] : MONO_COLORS[1];
      } else {
        d -= cardW * 2 + cardH;
        x = left;
        y = bottom - d;
        color = MONO_COLORS[0];
      }
      targets.push({ x, y, color });
    } else if (r < 0.66) {
      const angle = ((r - 0.56) / 0.1) * Math.PI * 2;
      targets.push({
        x: cx + Math.cos(angle) * 28,
        y: top - 78 + Math.sin(angle) * 28,
        color: angle < Math.PI ? MONO_COLORS[1] : MONO_COLORS[0],
      });
    } else if (r < 0.74) {
      const t = (r - 0.66) / 0.08;
      targets.push({
        x: left + t * cardW,
        y: top + 52,
        color: t < 0.5 ? MONO_COLORS[0] : MONO_COLORS[1],
      });
    } else if (r < 0.83) {
      const t = (r - 0.74) / 0.09;
      targets.push({
        x: left + 30 + t * (cardW - 60),
        y: top + 128 + (i % 2 === 0 ? -18 : 18),
        color: MONO_COLORS[0],
      });
    } else if (r < 0.92) {
      const t = (r - 0.83) / 0.09;
      targets.push({
        x: left + 30 + t * (cardW - 60),
        y: top + 216 + (i % 2 === 0 ? -18 : 18),
        color: MONO_COLORS[1],
      });
    } else {
      const t = (r - 0.92) / 0.08;
      targets.push({
        x: left + 30 + t * (cardW - 60),
        y: bottom - 56,
        color: MONO_COLORS[0],
      });
    }
  }

  return targets;
}

export function LoginIntroAnimation({
  onRevealStart,
  onComplete,
}: LoginIntroAnimationProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const revealFiredRef = useRef(false);
  const finishedRef = useRef(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      onRevealStart();
      onComplete();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (typeof document !== 'undefined' && document.fonts?.load) {
      void document.fonts.load('400 200px "Alfa Slab One"');
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const cx = () => width / 2;
    const cy = () => height / 2;

    // 1. Multi-layered larger converging circles (3 distinct depth layers)
    const maxRadius = Math.hypot(width, height) * 0.56;
    const orbs: ConvergeOrb[] = [];
    const layerConfigs: { count: number; minR: number; maxR: number; distMin: number; distMax: number; spinSign: number; delayMax: number }[] = [
      // Outer layer: very large bold circles
      { count: 18, minR: 18, maxR: 34, distMin: 0.85, distMax: 1.15, spinSign: 1, delayMax: 100 },
      // Middle layer: medium layered circles
      { count: 22, minR: 11, maxR: 22, distMin: 0.62, distMax: 0.92, spinSign: -1, delayMax: 140 },
      // Inner layer: crisp fast circles
      { count: 20, minR: 6, maxR: 13, distMin: 0.36, distMax: 0.65, spinSign: 1, delayMax: 160 },
    ];

    layerConfigs.forEach((cfg, layerIdx) => {
      for (let i = 0; i < cfg.count; i++) {
        orbs.push({
          angle: (i / cfg.count) * Math.PI * 2 + (Math.random() - 0.5) * 0.22,
          startDist: maxRadius * (cfg.distMin + Math.random() * (cfg.distMax - cfg.distMin)),
          spin: cfg.spinSign * (1.1 + Math.random() * 0.95),
          size: cfg.minR + Math.random() * (cfg.maxR - cfg.minR),
          layer: layerIdx as 0 | 1 | 2,
          color: MONO_COLORS[(i + layerIdx) % 3],
          delay: Math.random() * cfg.delayMax,
          hollow: i % 2 === 1,
        });
      }
    });

    // 2. Small burst dots that reassemble into login screen silhouette
    const DOT_COUNT = 240;
    const targets = sampleCardSilhouetteTargets(DOT_COUNT, width, height);
    const dots: BurstDot[] = targets.map((target, i) => {
      const angle = (i / DOT_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const speed = 135 + Math.random() * Math.min(width, height) * 0.56;
      const useWhite = i % 11 === 0;
      return {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        drag: 0.78 + Math.random() * 0.14,
        burstX: 0,
        burstY: 0,
        targetX: target.x,
        targetY: target.y,
        size: useWhite ? 2.2 : 1.7 + Math.random() * 2.4,
        color: useWhite ? WHITE_COLOR : target.color,
        twinkleOffset: Math.random() * Math.PI * 2,
        settleDelay: Math.random() * 190,
      };
    });

    // 3. Sharp spinning triangle shards (สะเก็ต 3 เหลี่ยม)
    const SHARD_COUNT = 88;
    const shardTargets = sampleCardSilhouetteTargets(SHARD_COUNT, width, height);
    const shards: TriangleShard[] = Array.from({ length: SHARD_COUNT }, (_, i) => {
      const angle = (i / SHARD_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const speed = 180 + Math.random() * Math.min(width, height) * 0.72;
      const useWhite = i % 9 === 0;
      const target = shardTargets[i];
      return {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        drag: 0.8 + Math.random() * 0.16,
        burstX: 0,
        burstY: 0,
        targetX: target.x,
        targetY: target.y,
        size: 5 + Math.random() * 11,
        angle: Math.random() * Math.PI * 2,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * (4.5 + Math.random() * 6.5),
        color: useWhite ? WHITE_COLOR : MONO_COLORS[i % 3],
        filled: i % 3 !== 0,
        settleDelay: Math.random() * 220,
        returnToFrame: i % 2 === 0,
      };
    });

    const startTime = performance.now();
    let rafId = 0;

    const finishNow = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      cancelAnimationFrame(rafId);
      if (!revealFiredRef.current) {
        revealFiredRef.current = true;
        onRevealStart();
      }
      onComplete();
    };

    const render = (now: number) => {
      const elapsed = now - startTime;
      const centerX = cx();
      const centerY = cy();

      if (elapsed >= TOTAL_DURATION) {
        finishNow();
        return;
      }

      if (elapsed >= PHASE_ASSEMBLE_END - 220 && !revealFiredRef.current) {
        revealFiredRef.current = true;
        onRevealStart();
      }

      let overlayAlpha = 1;
      if (elapsed > PHASE_ASSEMBLE_END) {
        const fadeProgress = (elapsed - PHASE_ASSEMBLE_END) / (TOTAL_DURATION - PHASE_ASSEMBLE_END);
        overlayAlpha = Math.max(0, 1 - fadeProgress);
      }

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = `rgba(5, 6, 8, ${(0.96 * overlayAlpha).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);

      // PHASE 1: Multi-layered large circles converging toward center
      if (elapsed <= PHASE_CONVERGE_END + 60) {
        const rawP = Math.min(1, elapsed / PHASE_CONVERGE_END);
        const coreScale = easeInCubic(rawP);

        // 5 concentric layered contracting rings
        for (let rIdx = 0; rIdx < 5; rIdx++) {
          const ringP = Math.min(1, Math.max(0, rawP * 1.18 - rIdx * 0.085));
          const easedRing = easeInCubic(ringP);
          const ringRadius = maxRadius * (1 - easedRing) * (0.95 - rIdx * 0.12) + 14;
          const color = MONO_COLORS[rIdx % 3];
          const alpha = (1 - ringP * 0.52) * (0.28 + (rIdx % 2) * 0.14);

          ctx.save();
          ctx.strokeStyle = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = rIdx % 2 === 0 ? 3 : 1.75;
          if (rIdx % 2 === 1) {
            ctx.setLineDash([18, 12]);
            ctx.lineDashOffset = elapsed * (rIdx === 1 ? -0.18 : 0.18);
          }
          ctx.beginPath();
          ctx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Converging circles across 3 depth layers
        for (let i = 0; i < orbs.length; i++) {
          const orb = orbs[i];
          const localP = Math.min(
            1,
            Math.max(0, (elapsed - orb.delay) / (PHASE_CONVERGE_END - orb.delay))
          );
          const eased = easeInCubic(localP);
          const dist = orb.startDist * (1 - eased);
          const ang = orb.angle + orb.spin * eased;
          const x = centerX + Math.cos(ang) * dist;
          const y = centerY + Math.sin(ang) * dist;

          const prevEased = easeInCubic(Math.max(0, localP - 0.07));
          const prevDist = orb.startDist * (1 - prevEased);
          const prevAng = orb.angle + orb.spin * prevEased;
          const px = centerX + Math.cos(prevAng) * prevDist;
          const py = centerY + Math.sin(prevAng) * prevDist;

          const [r, g, b] = orb.color;
          const baseAlpha = orb.layer === 0 ? 0.5 : orb.layer === 1 ? 0.68 : 0.85;
          const alpha = Math.min(1, baseAlpha * (0.45 + localP * 0.7));
          const currentSize = orb.size * (1 - localP * 0.32);

          // Motion trail
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(alpha * 0.42).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.5, currentSize * 0.36);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(x, y);
          ctx.stroke();

          // Outer bold circle (filled or hollow double-ring)
          if (orb.hollow) {
            ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = Math.max(2, currentSize * 0.18);
            ctx.beginPath();
            ctx.arc(x, y, currentSize, 0, Math.PI * 2);
            ctx.stroke();

            // Inner glowing nucleus
            ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.65).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(x, y, Math.max(2, currentSize * 0.28), 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(alpha * 0.82).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(x, y, currentSize, 0, Math.PI * 2);
            ctx.fill();

            // Inner layered ring accent
            ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.48).toFixed(3)})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(x, y, currentSize * 0.58, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // Larger multi-layered central energy core
        const coreRadius = 12 + coreScale * 54;
        const grad = ctx.createRadialGradient(
          centerX,
          centerY,
          4,
          centerX,
          centerY,
          coreRadius * 2.6
        );
        grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
        grad.addColorStop(0.3, 'rgba(220, 220, 225, 0.85)');
        grad.addColorStop(0.6, 'rgba(160, 160, 168, 0.45)');
        grad.addColorStop(0.85, 'rgba(90, 90, 98, 0.2)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(centerX, centerY, coreRadius * 2.6, 0, Math.PI * 2);
        ctx.fill();

        // Crisp concentric rings hugging the core
        for (let cIdx = 0; cIdx < 3; cIdx++) {
          const [r, g, b] = MONO_COLORS[cIdx];
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.45 + coreScale * 0.5).toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(centerX, centerY, coreRadius * (0.55 + cIdx * 0.32), 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // PHASE 2: Shockwave explosion into dots + spinning triangle shards
      if (elapsed > PHASE_CONVERGE_END && elapsed <= PHASE_BURST_END) {
        const localElapsed = elapsed - PHASE_CONVERGE_END;
        const burstDuration = PHASE_BURST_END - PHASE_CONVERGE_END;
        const p = Math.min(1, localElapsed / burstDuration);
        const eased = easeOutQuart(p);
        const ageSec = localElapsed / 1000;

        // Multi-layered shockwave rings
        for (let sIdx = 0; sIdx < 3; sIdx++) {
          const ringP = Math.max(0, Math.min(1, p * 1.2 - sIdx * 0.14));
          const flashRadius = easeOutQuart(ringP) * Math.min(width, height) * (0.64 - sIdx * 0.08);
          const flashAlpha = Math.max(0, (1 - ringP) * 0.85);
          if (flashAlpha > 0.01) {
            const color = sIdx === 0 ? WHITE_COLOR : MONO_COLORS[sIdx - 1];
            ctx.strokeStyle = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${flashAlpha.toFixed(3)})`;
            ctx.lineWidth = Math.max(1.2, (1 - ringP) * (10 - sIdx * 2));
            ctx.beginPath();
            ctx.arc(centerX, centerY, flashRadius, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // Small flying dots
        for (let i = 0; i < dots.length; i++) {
          const d = dots[i];
          const x = centerX + d.vx * eased * d.drag;
          const y = centerY + d.vy * eased * d.drag;
          d.burstX = x;
          d.burstY = y;

          const [r, g, b] = d.color;
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.95)`;
          ctx.beginPath();
          ctx.arc(x, y, d.size, 0, Math.PI * 2);
          ctx.fill();
        }

        // Spinning triangle shards (สะเก็ต 3 เหลี่ยม)
        for (let i = 0; i < shards.length; i++) {
          const s = shards[i];
          const x = centerX + s.vx * eased * s.drag;
          const y = centerY + s.vy * eased * s.drag;
          s.burstX = x;
          s.burstY = y;

          const rot = s.angle + s.rotSpeed * ageSec;
          const shardAlpha = Math.max(0.25, 1 - p * 0.15);
          drawTriangle(ctx, x, y, s.size * (1 - p * 0.15), rot, s.filled, s.color, shardAlpha);
        }
      }

      // PHASE 3: Dots & triangle shards coalesce into the login screen silhouette
      if (elapsed > PHASE_BURST_END) {
        const localElapsed = elapsed - PHASE_BURST_END;
        const assembleDuration = PHASE_ASSEMBLE_END - PHASE_BURST_END;
        const ageSec = (elapsed - PHASE_CONVERGE_END) / 1000;

        for (let i = 0; i < dots.length; i++) {
          const d = dots[i];
          const startX = d.burstX || centerX + d.vx * d.drag;
          const startY = d.burstY || centerY + d.vy * d.drag;
          const p = Math.min(
            1,
            Math.max(
              0,
              (localElapsed - d.settleDelay) / Math.max(200, assembleDuration - d.settleDelay)
            )
          );
          const eased = easeInOutCubic(p);

          const arcLift = Math.sin(p * Math.PI) * 18 * (i % 2 === 0 ? 1 : -1);
          const x = startX + (d.targetX - startX) * eased + arcLift * 0.45;
          const y = startY + (d.targetY - startY) * eased + arcLift;

          const [r, g, b] = d.color;
          const twinkle = 0.8 + 0.2 * Math.sin(now * 0.015 + d.twinkleOffset);
          const dotAlpha = Math.max(0, overlayAlpha * twinkle);
          const radius = d.size * (1 - eased * 0.2);

          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${dotAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, Math.max(1.1, radius), 0, Math.PI * 2);
          ctx.fill();
        }

        // Triangle shards either swoop back into the frame or drift & fade outward
        for (let i = 0; i < shards.length; i++) {
          const s = shards[i];
          const startX = s.burstX || centerX + s.vx * s.drag;
          const startY = s.burstY || centerY + s.vy * s.drag;
          const p = Math.min(
            1,
            Math.max(
              0,
              (localElapsed - s.settleDelay) / Math.max(200, assembleDuration - s.settleDelay)
            )
          );
          const eased = easeInOutCubic(p);

          if (s.returnToFrame) {
            const x = startX + (s.targetX - startX) * eased;
            const y = startY + (s.targetY - startY) * eased;
            const rot = s.angle + s.rotSpeed * ageSec * (1 - eased * 0.65);
            const alpha = Math.max(0, overlayAlpha * (1 - eased * 0.35));
            drawTriangle(ctx, x, y, s.size * (1 - eased * 0.52), rot, s.filled, s.color, alpha);
          } else {
            const drift = eased * 75;
            const normLen = Math.hypot(s.vx, s.vy) || 1;
            const x = startX + (s.vx / normLen) * drift;
            const y = startY + (s.vy / normLen) * drift;
            const rot = s.angle + s.rotSpeed * ageSec;
            const alpha = Math.max(0, overlayAlpha * (1 - p) * 0.85);
            if (alpha > 0.02) {
              drawTriangle(ctx, x, y, s.size * (1 - p * 0.4), rot, s.filled, s.color, alpha);
            }
          }
        }
      }

      // GIANT "777" explosion reveal that pops on burst and gradually fades out
      const TEXT_START = PHASE_CONVERGE_END;
      const TEXT_END = PHASE_ASSEMBLE_END - 180;
      if (elapsed > TEXT_START && elapsed < TEXT_END) {
        const tElapsed = elapsed - TEXT_START;
        const tDuration = TEXT_END - TEXT_START;
        const progress = Math.min(1, tElapsed / tDuration);

        let textAlpha = 1;
        if (tElapsed < 90) {
          textAlpha = easeOutQuart(tElapsed / 90);
        } else {
          const fadeP = (tElapsed - 90) / Math.max(1, tDuration - 90);
          textAlpha = Math.max(0, 1 - easeInOutCubic(Math.min(1, fadeP)));
        }

        // Continuously expand larger and larger without shrinking back
        const scale = 0.55 + easeOutQuart(progress) * 0.9 + progress * 0.9;

        // Subtle impact shake during the first 160ms of explosion
        const shakeAmt = tElapsed < 160 ? (1 - tElapsed / 160) * 7 : 0;
        const shakeX = shakeAmt > 0 ? Math.sin(tElapsed * 0.9) * shakeAmt : 0;
        const shakeY = shakeAmt > 0 ? Math.cos(tElapsed * 1.1) * shakeAmt : 0;

        const fontSize = Math.round(
          Math.min(width * 0.48, height * 0.58, 560)
        );
        const safeFontSize = Math.max(150, fontSize);

        ctx.save();
        ctx.translate(centerX + shakeX, centerY + shakeY);
        ctx.scale(scale, scale);

        // Expanding radial flash halo behind "777"
        const haloAlpha = Math.max(0, (1 - progress * 1.35) * 0.56);
        if (haloAlpha > 0.01) {
          const haloGrad = ctx.createRadialGradient(
            0,
            0,
            safeFontSize * 0.12,
            0,
            0,
            safeFontSize * 1.65
          );
          haloGrad.addColorStop(0, `rgba(255, 255, 255, ${haloAlpha.toFixed(3)})`);
          haloGrad.addColorStop(0.45, `rgba(205, 205, 212, ${(haloAlpha * 0.42).toFixed(3)})`);
          haloGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(0, 0, safeFontSize * 1.65, 0, Math.PI * 2);
          ctx.fill();
        }

        // Classic slot-machine slight forward slant
        ctx.transform(1, 0, -0.14, 1, 0, 0);
        ctx.font = `400 ${safeFontSize}px "Alfa Slab One", Impact, "Plus Jakarta Sans", serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Heavy double-border slot-reel outline
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(10, safeFontSize * 0.075);
        ctx.strokeStyle = `rgba(20, 20, 24, ${(textAlpha * 0.85).toFixed(3)})`;
        ctx.strokeText('777', 0, 0);

        ctx.lineWidth = Math.max(5, safeFontSize * 0.032);
        ctx.strokeStyle = `rgba(255, 255, 255, ${(textAlpha * 0.72).toFixed(3)})`;
        ctx.shadowColor = `rgba(255, 255, 255, ${(textAlpha * 0.85).toFixed(3)})`;
        ctx.shadowBlur = Math.max(18, safeFontSize * 0.22);
        ctx.strokeText('777', 0, 0);

        // Vertical chrome silver-white metallic fill
        const textGrad = ctx.createLinearGradient(0, -safeFontSize * 0.52, 0, safeFontSize * 0.52);
        textGrad.addColorStop(0, `rgba(255, 255, 255, ${textAlpha.toFixed(3)})`);
        textGrad.addColorStop(0.45, `rgba(240, 240, 245, ${textAlpha.toFixed(3)})`);
        textGrad.addColorStop(0.55, `rgba(180, 180, 190, ${textAlpha.toFixed(3)})`);
        textGrad.addColorStop(1, `rgba(245, 245, 250, ${textAlpha.toFixed(3)})`);
        ctx.fillStyle = textGrad;
        ctx.shadowBlur = Math.max(14, safeFontSize * 0.14);
        ctx.fillText('777', 0, 0);

        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        finishNow();
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('keydown', handleKeyDown);
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onRevealStart, onComplete]);

  return (
    <canvas
      ref={canvasRef}
      onClick={() => {
        if (finishedRef.current) return;
        finishedRef.current = true;
        if (!revealFiredRef.current) {
          revealFiredRef.current = true;
          onRevealStart();
        }
        onComplete();
      }}
      title="คลิกเพื่อข้ามแอนิเมชัน"
      className="fixed inset-0 z-50 w-full h-full cursor-pointer"
    />
  );
}
