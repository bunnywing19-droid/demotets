import { useEffect, useRef } from 'react';

const REEL_STOP_DURATIONS_MS = [1900, 3200, 4500];
const WAIT_AFTER_STOP_MS = 5_000;
const EXTRA_LOOPS = [2, 3, 4];
const ITEM_HEIGHT_EM = 1.15;
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
// Repeat digits enough times for seamless long spinning without visual jump
const STRIP_REPEATS = 8;
const STRIP_DIGITS = Array.from({ length: STRIP_REPEATS }, () => DIGITS).flat();

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function randomDigit(): number {
  return Math.floor(Math.random() * 10);
}

export function SlotNumbersBackground() {
  const stripRefs = useRef<(HTMLDivElement | null)[]>([null, null, null]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const currentDigits = [7, 7, 7];

    const setReelOffset = (index: number, positionInDigits: number) => {
      const el = stripRefs.current[index];
      if (!el) return;
      // Keep position wrapped within safe repeat range
      const wrapped = ((positionInDigits % 10) + 10) % 10;
      const totalOffset = (10 + wrapped - 1) * ITEM_HEIGHT_EM;
      el.style.transform = `translate3d(0, -${totalOffset}em, 0)`;
    };

    // Initial landing on 7-7-7
    for (let i = 0; i < 3; i++) {
      setReelOffset(i, currentDigits[i]);
    }

    if (prefersReducedMotion) return;

    let rafId = 0;
    let waitTimer = 0;
    let cancelled = false;

    const startSpin = () => {
      if (cancelled) return;

      const startDigits = [...currentDigits];
      const targets = [randomDigit(), randomDigit(), randomDigit()];
      const travelDigits = targets.map((target, i) => {
        const delta = (target - startDigits[i] + 10) % 10;
        return EXTRA_LOOPS[i] * 10 + delta;
      });
      const startTime = performance.now();
      const maxDuration = REEL_STOP_DURATIONS_MS[2];

      const tick = (now: number) => {
        if (cancelled) return;
        const elapsed = now - startTime;

        for (let i = 0; i < 3; i++) {
          const duration = REEL_STOP_DURATIONS_MS[i];
          const el = stripRefs.current[i];
          if (!el) continue;

          if (elapsed >= duration) {
            currentDigits[i] = targets[i];
            const finalPos = (10 + targets[i] - 1) * ITEM_HEIGHT_EM;
            el.style.transform = `translate3d(0, -${finalPos}em, 0)`;
          } else {
            const p = elapsed / duration;
            const eased = easeOutCubic(p);
            const currentPos = startDigits[i] + travelDigits[i] * eased;
            // Smooth continuous offset using modulo across middle loops
            const modPos = ((currentPos % 10) + 10) % 10;
            const totalOffset = (10 + modPos - 1) * ITEM_HEIGHT_EM;
            el.style.transform = `translate3d(0, -${totalOffset}em, 0)`;
          }
        }

        if (elapsed < maxDuration) {
          rafId = requestAnimationFrame(tick);
        } else {
          // Wait 15 seconds after all 3 reels have stopped before spinning again
          waitTimer = window.setTimeout(() => {
            startSpin();
          }, WAIT_AFTER_STOP_MS);
        }
      };

      rafId = requestAnimationFrame(tick);
    };

    // Start the first spin shortly after entering the dashboard
    waitTimer = window.setTimeout(() => {
      startSpin();
    }, 1200);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(waitTimer);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden flex items-center justify-center bg-[#050608]"
    >
      {/* Soft centered atmospheric glow */}
      <div
        className="w-[70vmin] h-[70vmin] rounded-full blur-3xl opacity-20"
        style={{
          background:
            'radial-gradient(circle, rgba(56, 189, 248, 0.55) 0%, rgba(16, 185, 129, 0.16) 45%, rgba(5, 6, 8, 0) 75%)',
        }}
      />

      {/* Centered 3-reel x 3-row vertical slot drum */}
      <div
        className="absolute inset-0 flex items-center justify-center opacity-22"
        style={{
          fontFamily: '"Alfa Slab One", Impact, "Plus Jakarta Sans", serif',
          fontSize: 'clamp(4.5rem, 17vw, 13.5rem)',
          lineHeight: `${ITEM_HEIGHT_EM}em`,
        }}
      >
        <div
          className="flex items-center justify-center gap-3 sm:gap-6 text-white"
          style={{
            transform: 'skewX(-8deg)',
            textShadow:
              '0 0 34px rgba(56, 189, 248, 0.55), 0 0 76px rgba(56, 189, 248, 0.25)',
            WebkitTextStroke: '1.5px rgba(125, 211, 252, 0.45)',
          }}
        >
          {[0, 1, 2].map((reelIdx) => (
            <div
              key={reelIdx}
              className="relative overflow-hidden"
              style={{
                height: `${ITEM_HEIGHT_EM * 3}em`,
                width: '0.82em',
                maskImage:
                  'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 22%, black 38%, black 62%, rgba(0,0,0,0.45) 78%, transparent 100%)',
                WebkitMaskImage:
                  'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 22%, black 38%, black 62%, rgba(0,0,0,0.45) 78%, transparent 100%)',
              }}
            >
              <div
                ref={(el) => {
                  stripRefs.current[reelIdx] = el;
                }}
                className="flex flex-col items-center will-change-transform"
              >
                {STRIP_DIGITS.map((digit, i) => (
                  <span
                    key={i}
                    className="block w-full text-center shrink-0"
                    style={{ height: `${ITEM_HEIGHT_EM}em`, lineHeight: `${ITEM_HEIGHT_EM}em` }}
                  >
                    {digit}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
