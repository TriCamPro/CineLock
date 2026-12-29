import { useCallback, useEffect, useRef, useState } from 'react';
import { Unlock } from 'lucide-react';

interface BlackoutOverlayProps {
  active: boolean;
  onUnlock: () => void;
}

const HOLD_DURATION_MS = 1500;
const DOUBLE_TAP_WINDOW_MS = 320;
const REVEAL_TIMEOUT_MS = 4500;

/**
 * Pure #000000 AMOLED blackout overlay to turn off display pixels while keeping audio alive.
 * Blocks accidental single taps. Double-tap or hold for 1.5s to reveal the dim unlock button.
 */
export function BlackoutOverlay({ active, onUnlock }: BlackoutOverlayProps) {
  const [unlockVisible, setUnlockVisible] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);

  const holdTimerRef = useRef<number | null>(null);
  const holdRafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const lastTapRef = useRef<number>(0);
  const hideTimerRef = useRef<number | null>(null);

  const clearHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (holdRafRef.current !== null) {
      window.cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    holdStartRef.current = 0;
    setHoldProgress(0);
  }, []);

  const revealUnlockButton = useCallback(() => {
    setUnlockVisible(true);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setUnlockVisible(false);
      hideTimerRef.current = null;
    }, REVEAL_TIMEOUT_MS);
  }, []);

  // Enter Fullscreen API when blackout activates; exit cleanly when unlocking
  useEffect(() => {
    if (!active) {
      clearHold();
      setUnlockVisible(false);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      return;
    }

    const enterFullscreen = async () => {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        // Fullscreen may be unavailable on iOS Safari or restricted WebViews
      }
    };

    void enterFullscreen();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        revealUnlockButton();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearHold();
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      if (document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, [active, clearHold, revealUnlockButton]);

  if (!active) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Allow direct tap on the revealed unlock button
    if ((e.target as HTMLElement).closest('button[data-blackout-unlock="true"]')) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();

    const now = Date.now();
    // Double-tap anywhere reveals unlock button
    if (now - lastTapRef.current <= DOUBLE_TAP_WINDOW_MS) {
      lastTapRef.current = 0;
      clearHold();
      revealUnlockButton();
      return;
    }
    lastTapRef.current = now;

    // Start 1.5s press-and-hold timer
    clearHold();
    holdStartRef.current = performance.now();

    const tick = (ts: number) => {
      const elapsed = ts - holdStartRef.current;
      const pct = Math.min(1, elapsed / HOLD_DURATION_MS);
      setHoldProgress(pct);
      if (pct < 1) {
        holdRafRef.current = window.requestAnimationFrame(tick);
      }
    };
    holdRafRef.current = window.requestAnimationFrame(tick);

    holdTimerRef.current = window.setTimeout(() => {
      clearHold();
      revealUnlockButton();
    }, HOLD_DURATION_MS);
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button[data-blackout-unlock="true"]')) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    clearHold();
  };

  const handleUnlockClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    clearHold();
    setUnlockVisible(false);
    onUnlock();
  };

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - holdProgress);

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black select-none touch-none"
      role="dialog"
      aria-modal="true"
      aria-label="Screen blackout lock active. Double-tap or press and hold for 1.5 seconds to reveal unlock button."
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onPointerLeave={handlePointerUpOrCancel}
      onContextMenu={(e) => e.preventDefault()}
      style={{ backgroundColor: '#000000' }}
    >
      {/* Dim hold progress ring — only visible during an active press-and-hold */}
      {holdProgress > 0.04 && !unlockVisible && (
        <div className="pointer-events-none flex flex-col items-center gap-3">
          <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
            <circle
              cx="32"
              cy="32"
              r={ringRadius}
              fill="none"
              stroke="rgba(148,163,184,0.2)"
              strokeWidth="2.5"
            />
            <circle
              cx="32"
              cy="32"
              r={ringRadius}
              fill="none"
              stroke="rgba(34,211,238,0.55)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              transform="rotate(-90 32 32)"
            />
          </svg>
          <span className="text-[11px] tracking-wide text-white/30">Hold to unlock</span>
        </div>
      )}

      {/* Subtle dim unlock button revealed by double-tap or 1.5s hold */}
      {unlockVisible && (
        <button
          type="button"
          data-blackout-unlock="true"
          onClick={handleUnlockClick}
          className="flex min-h-[56px] items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.04] px-7 py-3.5 text-sm font-medium text-white/70 transition-colors active:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#22D3EE]/60"
        >
          <Unlock className="h-4 w-4 text-[#22D3EE]/75" />
          <span>Unlock Screen</span>
        </button>
      )}
    </div>
  );
}
