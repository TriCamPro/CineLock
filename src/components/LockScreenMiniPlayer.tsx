import { useEffect, useState } from 'react';
import {
  Lock,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Unlock,
} from 'lucide-react';
import type { RepeatMode, VideoRecord } from '../types';
import { Skimmer } from './Skimmer';

interface LockScreenMiniPlayerProps {
  video: VideoRecord | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  repeatMode: RepeatMode;
  audioOnlyMode: boolean;
  canPiP: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onCycleRepeat: () => void;
  onSeek: (timeSec: number) => void;
  onRequestPiP: () => void;
  onUnlock: () => void;
  videoSlotRef: React.RefObject<HTMLDivElement | null>;
}

export function LockScreenMiniPlayer({
  video,
  isPlaying,
  currentTime,
  duration,
  repeatMode,
  audioOnlyMode,
  canPiP,
  onTogglePlay,
  onPrev,
  onNext,
  onCycleRepeat,
  onSeek,
  onRequestPiP,
  onUnlock,
  videoSlotRef,
}: LockScreenMiniPlayerProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const timeStr = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const dateStr = now.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const repeatLabel =
    repeatMode === 'one'
      ? 'Repeat one'
      : repeatMode === 'all'
      ? 'Repeat all'
      : 'Repeat off';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-black px-5 py-8 pt-safe pb-safe"
      role="dialog"
      aria-modal="true"
      aria-label="Lock Screen Mini Player"
    >
      {/* Top Lock Clock (AMOLED friendly) */}
      <div className="flex flex-col items-center text-center">
        <div className="flex items-center gap-1.5 text-xs text-[#94A0B4]">
          <Lock className="h-3.5 w-3.5 text-[#22D3EE]" />
          <span>CineLock Mini Display</span>
        </div>
        <div className="mt-3 font-display text-6xl font-medium tracking-tight text-[#F2F4F8] tabular-nums">
          {timeStr}
        </div>
        <div className="mt-1 text-sm text-[#94A0B4]">{dateStr}</div>
      </div>

      {/* Mini Live Video Player Card */}
      <div className="w-full max-w-md rounded-3xl border border-[#222734] bg-[#0D0F14] p-4">
        <div
          ref={videoSlotRef}
          className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black"
        >
          {(!video || audioOnlyMode) && (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center">
              <Lock className="h-7 w-7 text-[#22D3EE]" />
              <span className="text-xs text-[#94A0B4]">
                {video ? 'Audio-only power saver' : 'No video selected'}
              </span>
            </div>
          )}
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate font-display text-base font-semibold text-[#F2F4F8]">
              {video ? video.title : 'Ready to play'}
            </div>
            <div className="truncate text-xs text-[#94A0B4]">
              {video ? video.folderName : 'Add videos to start playback'}
            </div>
          </div>
          {canPiP && video && (
            <button
              type="button"
              onClick={onRequestPiP}
              aria-label="Open Picture-in-Picture"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#94A0B4] transition-colors hover:bg-[#151821] hover:text-[#22D3EE]"
            >
              <PictureInPicture2 className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="mt-3">
          <Skimmer
            currentTime={currentTime}
            duration={duration}
            onSeek={onSeek}
            compact
            label="Lock screen playback skimmer"
          />
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label={repeatLabel}
            title={repeatLabel}
            className={`flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-[#22D3EE] ${
              repeatMode === 'off'
                ? 'text-[#94A0B4] hover:bg-[#151821] hover:text-[#F2F4F8]'
                : 'text-[#22D3EE] hover:bg-[#151821]'
            }`}
          >
            {repeatMode === 'one' ? (
              <Repeat1 className="h-5 w-5" />
            ) : (
              <Repeat className="h-5 w-5" />
            )}
          </button>

          <button
            type="button"
            onClick={onPrev}
            disabled={!video}
            aria-label="Previous video"
            className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-[#F2F4F8] transition-colors hover:bg-[#151821] disabled:opacity-35"
          >
            <SkipBack className="h-6 w-6" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!video}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-[#22D3EE] text-black transition-transform active:scale-95 disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
          >
            {isPlaying ? (
              <Pause className="h-6 w-6 fill-current" />
            ) : (
              <Play className="h-6 w-6 translate-x-0.5 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={!video}
            aria-label="Next video"
            className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-[#F2F4F8] transition-colors hover:bg-[#151821] disabled:opacity-35"
          >
            <SkipForward className="h-6 w-6" />
          </button>

          <div className="min-w-[48px] text-center font-mono text-[11px] text-[#94A0B4]">
            {repeatMode === 'one' ? '1x' : repeatMode === 'all' ? 'All' : 'Off'}
          </div>
        </div>
      </div>

      {/* Unlock control */}
      <button
        type="button"
        onClick={onUnlock}
        className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[#222734] bg-[#0D0F14] px-6 text-sm font-medium text-[#F2F4F8] transition-colors hover:border-[#22D3EE]/50 hover:text-[#22D3EE] focus-visible:outline-2 focus-visible:outline-[#22D3EE]"
      >
        <Unlock className="h-4 w-4" />
        Unlock to App
      </button>
    </div>
  );
}
