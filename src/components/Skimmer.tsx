import { useState } from 'react';
import { formatDuration } from '../utils/format';

interface SkimmerProps {
  currentTime: number;
  duration: number;
  onSeek: (timeSec: number) => void;
  compact?: boolean;
  label?: string;
}

export function Skimmer({
  currentTime,
  duration,
  onSeek,
  compact = false,
  label = 'Playback position',
}: SkimmerProps) {
  const [scrubValue, setScrubValue] = useState<number | null>(null);
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const shownTime = scrubValue !== null ? scrubValue : Math.min(currentTime, safeDuration || currentTime);
  const progressPct = safeDuration > 0 ? Math.min(100, Math.max(0, (shownTime / safeDuration) * 100)) : 0;

  return (
    <div className="w-full select-none">
      <div className="relative flex items-center">
        <div className="pointer-events-none absolute inset-x-0 h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/15">
          <div
            className="h-full bg-[#0891B2] dark:bg-[#22D3EE]"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={safeDuration || 100}
          step={0.1}
          disabled={safeDuration <= 0}
          value={safeDuration > 0 ? shownTime : 0}
          aria-label={label}
          onChange={(e) => {
            const next = Number(e.target.value);
            setScrubValue(next);
          }}
          onPointerUp={() => {
            if (scrubValue !== null) {
              onSeek(scrubValue);
              setScrubValue(null);
            }
          }}
          onKeyUp={(e) => {
            if (scrubValue !== null || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              onSeek(Number((e.currentTarget as HTMLInputElement).value));
              setScrubValue(null);
            }
          }}
          onBlur={() => {
            if (scrubValue !== null) {
              onSeek(scrubValue);
              setScrubValue(null);
            }
          }}
          className="cinelock-skimmer relative z-10 w-full disabled:cursor-not-allowed disabled:opacity-40"
        />
      </div>
      <div
        className={`flex items-center justify-between font-mono tabular-nums text-slate-500 dark:text-[#94A0B4] ${
          compact ? 'text-[11px] -mt-1' : 'text-xs'
        }`}
      >
        <span className="text-slate-900 dark:text-[#F2F4F8]">{formatDuration(shownTime)}</span>
        <span>{formatDuration(safeDuration)}</span>
      </div>
    </div>
  );
}
