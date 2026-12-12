import { useEffect, useRef } from 'react';

const RING_COUNT = 12;
const DOT_COUNT = 116;
const CYCLE_DURATION_MS = 22000;
const MAX_DOT_RADIUS = 14.5;
const WAVE_FREQ = 8;
const WAVE_AMP = 16;

function mixRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * k),
    Math.round(c1[1] + (c2[1] - c1[1]) * k),
    Math.round(c1[2] + (c2[2] - c1[2]) * k),
  ];
}

// Ocean blue gradient: bright sea-foam cyan -> ocean blue -> deep navy blue
const SEA_HIGHLIGHT: [number, number, number] = [125, 211, 252];
const OCEAN_BLUE: [number, number, number] = [14, 165, 233];
const DEEP_SEA: [number, number, number] = [3, 105, 161];

function sampleOceanColor(distRatio: number): [number, number, number] {
  if (distRatio < 0.45) {
    return mixRgb(SEA_HIGHLIGHT, OCEAN_BLUE, distRatio / 0.45);
  }
  return mixRgb(OCEAN_BLUE, DEEP_SEA, (distRatio - 0.45) / 0.55);
}

export function DotWaveBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let rafId = 0;
    const startOrigin = performance.now();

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

    const drawFrame = (elapsed: number) => {
      ctx.fillStyle = '#050608';
      ctx.fillRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const maxRadius = Math.hypot(width, height) * 0.56;
      const basePhase = (elapsed % CYCLE_DURATION_MS) / CYCLE_DURATION_MS;
      const step = (Math.PI * 2) / DOT_COUNT;

      // Always render a fixed constant number of evenly spaced ocean-blue wave rings
      for (let rIdx = 0; rIdx < RING_COUNT; rIdx++) {
        const p = (basePhase + rIdx / RING_COUNT) % 1;
        // Very slow, smooth outward expansion from the center
        const eased = Math.pow(p, 1.05);
        const baseRadius = eased * maxRadius;
        const phaseShift = rIdx * 0.26;

        for (let d = 0; d < DOT_COUNT; d++) {
          const angle = d * step + phaseShift;
          // Gentle slow harmonic wave undulation
          const primaryWave = Math.sin(angle * WAVE_FREQ - p * 4.2 + rIdx * 0.9);
          const secondaryWave = Math.sin(angle * (WAVE_FREQ * 2) + p * 3.0 - rIdx * 0.5);
          const waveOffset =
            (primaryWave * 0.72 + secondaryWave * 0.28) * WAVE_AMP * (1 - p * 0.45);

          const drawRadius = Math.max(0, baseRadius + waveOffset);
          const distRatio = Math.min(1, drawRadius / maxRadius);

          // Very large dots near center, gradually shrinking to zero toward the edge
          const dotRadius = MAX_DOT_RADIUS * Math.pow(1 - distRatio, 1.55);
          if (dotRadius < 0.35) continue;

          // Smooth fade-in right at the center, then gradually fade blue opacity & saturation over time
          const centerFade = Math.min(1, p * 12);
          const timeFade = Math.pow(1 - p, 1.7);
          const edgeFade = Math.pow(1 - distRatio, 1.1);
          const alpha = centerFade * timeFade * edgeFade * 0.94;
          if (alpha < 0.015) continue;

          // Gradually desaturate ocean blue into soft muted gray as time passes
          const vividBlue = sampleOceanColor(distRatio);
          const fadedGray: [number, number, number] = [95, 110, 125];
          const colorIntensity = Math.pow(1 - p, 1.45);
          const [r, g, b] = mixRgb(fadedGray, vividBlue, colorIntensity);
          const dx = cx + Math.cos(angle) * drawRadius;
          const dy = cy + Math.sin(angle) * drawRadius;

          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(dx, dy, dotRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    resize();

    if (prefersReducedMotion) {
      drawFrame(0);
      const onResizeStatic = () => {
        resize();
        drawFrame(0);
      };
      window.addEventListener('resize', onResizeStatic);
      return () => {
        window.removeEventListener('resize', onResizeStatic);
      };
    }

    const render = (now: number) => {
      drawFrame(now - startOrigin);
      rafId = requestAnimationFrame(render);
    };

    window.addEventListener('resize', resize);
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
}
