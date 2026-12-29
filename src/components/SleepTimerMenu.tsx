import { Moon, X } from 'lucide-react';
import type { SleepTimerMode } from '../types';

interface SleepTimerModalProps {
  open: boolean;
  mode: SleepTimerMode;
  remainingSec: number | null;
  onSelect: (mode: SleepTimerMode) => void;
  onClose: () => void;
}

const OPTIONS: Array<{ value: SleepTimerMode; label: string; description: string }> = [
  { value: 'off', label: 'Off', description: 'Keep playing normally' },
  { value: '15', label: '15 minutes', description: 'Pause playback after 15 minutes' },
  { value: '30', label: '30 minutes', description: 'Pause playback after 30 minutes' },
  { value: '60', label: '60 minutes', description: 'Pause playback after 1 hour' },
  {
    value: 'end_of_video',
    label: 'End of current video',
    description: 'Pause automatically when this video finishes',
  },
];

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function SleepTimerModal({
  open,
  mode,
  remainingSec,
  onSelect,
  onClose,
}: SleepTimerModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 backdrop-blur-sm dark:bg-black/80 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sleep timer"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-t-3xl border border-slate-200 bg-white px-5 pb-6 pt-3 dark:border-[#222734] dark:bg-[#0D0F14] sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300 dark:bg-[#2B3142] sm:hidden" />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Moon className="h-4 w-4 text-[#0891B2] dark:text-[#22D3EE]" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F2F4F8]">
              Sleep Timer
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sleep timer"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-[#94A0B4] dark:hover:bg-[#151821]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {mode !== 'off' && (
          <p className="mt-2 text-xs text-[#0891B2] tabular-nums dark:text-[#22D3EE]">
            {mode === 'end_of_video'
              ? 'Active: pausing when the current video finishes'
              : remainingSec !== null
              ? `Active: pausing in ${formatCountdown(remainingSec)}`
              : 'Timer active'}
          </p>
        )}

        <div className="mt-3 divide-y divide-slate-200 dark:divide-[#222734]">
          {OPTIONS.map((opt) => {
            const active = mode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onSelect(opt.value);
                  onClose();
                }}
                className="flex min-h-[54px] w-full items-center justify-between gap-3 py-2.5 text-left"
              >
                <div>
                  <div
                    className={`text-sm font-medium ${
                      active
                        ? 'text-[#0891B2] dark:text-[#22D3EE]'
                        : 'text-slate-900 dark:text-[#F2F4F8]'
                    }`}
                  >
                    {opt.label}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-[#94A0B4]">
                    {opt.description}
                  </div>
                </div>
                {active && (
                  <span className="shrink-0 text-xs font-semibold text-[#0891B2] dark:text-[#22D3EE]">
                    On
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
