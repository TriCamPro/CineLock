import {
  ArrowLeft,
  Headphones,
  Lock,
  Moon,
  MoonStar,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RepeatMode, SleepTimerMode, VideoRecord } from '../types';
import { formatDuration } from '../utils/format';
import { Skimmer } from './Skimmer';

interface PlayerViewProps {
  video: VideoRecord | null;
  queue: VideoRecord[];
  queueLabel: string;
  isPlaying: boolean;
  isMuted: boolean;
  currentTime: number;
  duration: number;
  repeatMode: RepeatMode;
  shuffleEnabled: boolean;
  sleepTimerMode: SleepTimerMode;
  sleepRemainingSec: number | null;
  audioOnlyMode: boolean;
  lockScreenMiniEnabled: boolean;
  canPiP: boolean;
  onBack: () => void;
  onSelectVideo: (video: VideoRecord) => void;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeekRelative: (deltaSec: number) => void;
  onCycleRepeat: () => void;
  onToggleShuffle: () => void;
  onOpenSleepTimer: () => void;
  onToggleAudioOnly: () => void;
  onSeek: (timeSec: number) => void;
  onOpenLockDisplay: () => void;
  onOpenBlackout: () => void;
  onRequestPiP: () => void;
  videoSlotRef: React.RefObject<HTMLDivElement | null>;
}

function formatTimerShort(mode: SleepTimerMode, remainingSec: number | null): string {
  if (mode === 'off') return 'Timer';
  if (mode === 'end_of_video') return 'End';
  if (remainingSec === null) return `${mode}m`;
  const m = Math.floor(remainingSec / 60);
  const s = remainingSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function PlayerView({
  video,
  queue,
  queueLabel,
  isPlaying,
  isMuted,
  currentTime,
  duration,
  repeatMode,
  shuffleEnabled,
  sleepTimerMode,
  sleepRemainingSec,
  audioOnlyMode,
  lockScreenMiniEnabled,
  canPiP,
  onBack,
  onSelectVideo,
  onTogglePlay,
  onToggleMute,
  onPrev,
  onNext,
  onSeekRelative,
  onCycleRepeat,
  onToggleShuffle,
  onOpenSleepTimer,
  onToggleAudioOnly,
  onSeek,
  onOpenLockDisplay,
  onOpenBlackout,
  onRequestPiP,
  videoSlotRef,
}: PlayerViewProps) {
  const repeatLabel =
    repeatMode === 'one'
      ? 'Repeat one'
      : repeatMode === 'all'
      ? 'Repeat all'
      : 'Repeat off';

  return (
    <div className="grid grid-cols-1 gap-8 pb-24 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 whitespace-nowrap dark:text-[#94A0B4] dark:hover:bg-[#0D0F14] dark:hover:text-[#F2F4F8]"
          >
            <ArrowLeft className="h-4 w-4" />
            Library
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleAudioOnly}
              aria-pressed={audioOnlyMode}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                audioOnlyMode
                  ? 'border-[#0891B2] bg-[#0891B2]/10 text-[#0891B2] dark:border-[#22D3EE] dark:bg-[#22D3EE]/10 dark:text-[#22D3EE]'
                  : 'border-slate-200 bg-white text-slate-700 hover:text-slate-900 dark:border-[#222734] dark:bg-[#0D0F14] dark:text-[#94A0B4] dark:hover:text-[#F2F4F8]'
              }`}
            >
              <Headphones className="h-4 w-4" />
              Audio only
            </button>

            {canPiP && video && (
              <button
                type="button"
                onClick={onRequestPiP}
                aria-label="Floating mini player"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:text-[#0891B2] dark:border-[#222734] dark:bg-[#0D0F14] dark:text-[#94A0B4] dark:hover:text-[#22D3EE]"
              >
                <PictureInPicture2 className="h-4 w-4" />
              </button>
            )}

            {lockScreenMiniEnabled && (
              <button
                type="button"
                onClick={onOpenLockDisplay}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-800 hover:border-[#0891B2]/50 hover:text-[#0891B2] whitespace-nowrap shrink-0 dark:border-[#222734] dark:bg-[#0D0F14] dark:text-[#F2F4F8] dark:hover:border-[#22D3EE]/50 dark:hover:text-[#22D3EE]"
              >
                <MoonStar className="h-3.5 w-3.5" />
                Mini lock
              </button>
            )}
          </div>
        </div>

        {/* Persistent Video Slot */}
        <div
          ref={videoSlotRef}
          className="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-200 bg-black dark:border-[#222734]"
        >
          {(!video || audioOnlyMode) && (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0D0F14] text-[#22D3EE]">
                <Headphones className="h-8 w-8" />
              </div>
              <div>
                <div className="font-display text-base font-semibold text-[#F2F4F8]">
                  {video ? 'AMOLED audio-only mode' : 'Select a video from Library'}
                </div>
                <div className="mt-1 text-xs text-[#94A0B4]">
                  {video
                    ? 'Screen output dimmed to save battery while audio plays in the background.'
                    : 'Your added MP4s and music videos will play here.'}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Info + Full MP3-Style Transport */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 transition-colors duration-200 dark:border-[#222734] dark:bg-[#0D0F14]">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="truncate font-display text-xl font-semibold text-slate-900 dark:text-[#F2F4F8]">
                {video ? video.title : 'Nothing playing'}
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-[#94A0B4]">
                {video ? `${video.folderName} · ${queueLabel}` : 'Pick a track to start'}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#94A0B4] dark:hover:bg-[#151821] dark:hover:text-[#F2F4F8]"
            >
              {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
          </div>

          <div className="mt-5">
            <Skimmer currentTime={currentTime} duration={duration} onSeek={onSeek} />
          </div>

          {/* Main transport row: Prev, -10s, Play/Pause, +10s, Next */}
          <div className="mt-4 flex items-center justify-center gap-2 sm:gap-5">
            <button
              type="button"
              onClick={onPrev}
              disabled={!video}
              aria-label="Previous video"
              className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-slate-900 transition-colors hover:bg-slate-100 disabled:opacity-35 dark:text-[#F2F4F8] dark:hover:bg-[#151821]"
            >
              <SkipBack className="h-6 w-6" />
            </button>

            <button
              type="button"
              onClick={() => onSeekRelative(-10)}
              disabled={!video}
              aria-label="Back 10 seconds"
              title="Back 10s"
              className="flex min-h-[48px] min-w-[48px] flex-col items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 dark:text-[#F2F4F8] dark:hover:bg-[#151821]"
            >
              <RotateCcw className="h-4 w-4" />
              <span className="font-mono text-[10px] tabular-nums">-10s</span>
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              disabled={!video}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-[#0891B2] text-white transition-transform active:scale-95 disabled:opacity-35 dark:bg-[#22D3EE] dark:text-black"
            >
              {isPlaying ? (
                <Pause className="h-7 w-7 fill-current" />
              ) : (
                <Play className="h-7 w-7 translate-x-0.5 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSeekRelative(10)}
              disabled={!video}
              aria-label="Forward 10 seconds"
              title="Forward 10s"
              className="flex min-h-[48px] min-w-[48px] flex-col items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 dark:text-[#F2F4F8] dark:hover:bg-[#151821]"
            >
              <RotateCw className="h-4 w-4" />
              <span className="font-mono text-[10px] tabular-nums">+10s</span>
            </button>

            <button
              type="button"
              onClick={onNext}
              disabled={!video}
              aria-label="Next video"
              className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-slate-900 transition-colors hover:bg-slate-100 disabled:opacity-35 dark:text-[#F2F4F8] dark:hover:bg-[#151821]"
            >
              <SkipForward className="h-6 w-6" />
            </button>
          </div>

          {/* Secondary MP3 control bar: Shuffle, Repeat, Sleep Timer, Blackout Lock */}
          <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 dark:border-[#222734]">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-pressed={shuffleEnabled}
              aria-label={shuffleEnabled ? 'Shuffle on' : 'Shuffle off'}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                shuffleEnabled
                  ? 'bg-[#0891B2]/10 text-[#0891B2] dark:bg-[#22D3EE]/10 dark:text-[#22D3EE]'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-[#94A0B4] dark:hover:bg-[#151821]'
              }`}
            >
              <Shuffle className="h-4 w-4" />
              Shuffle
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={repeatLabel}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                repeatMode !== 'off'
                  ? 'bg-[#0891B2]/10 text-[#0891B2] dark:bg-[#22D3EE]/10 dark:text-[#22D3EE]'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-[#94A0B4] dark:hover:bg-[#151821]'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="h-4 w-4" />
              ) : (
                <Repeat className="h-4 w-4" />
              )}
              {repeatMode === 'one' ? 'One' : repeatMode === 'all' ? 'All' : 'Repeat'}
            </button>

            <button
              type="button"
              onClick={onOpenSleepTimer}
              aria-label="Open sleep timer"
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium tabular-nums transition-colors whitespace-nowrap ${
                sleepTimerMode !== 'off'
                  ? 'bg-[#0891B2]/10 text-[#0891B2] dark:bg-[#22D3EE]/10 dark:text-[#22D3EE]'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-[#94A0B4] dark:hover:bg-[#151821]'
              }`}
            >
              <Moon className="h-4 w-4" />
              {formatTimerShort(sleepTimerMode, sleepRemainingSec)}
            </button>

            <button
              type="button"
              onClick={onOpenBlackout}
              aria-label="Black out screen to save battery while playing"
              title="Screen Lock / Blackout"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-[#0891B2] whitespace-nowrap dark:text-[#F2F4F8] dark:hover:bg-[#151821] dark:hover:text-[#22D3EE]"
            >
              <Lock className="h-4 w-4" />
              <span className="hidden sm:inline">Blackout</span>
            </button>
          </div>
        </div>
      </div>

      {/* Desktop / Stacked Up Next Queue */}
      <aside className="rounded-2xl border border-slate-200 bg-white p-4 transition-colors duration-200 dark:border-[#222734] dark:bg-[#0D0F14]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-[#F2F4F8]">
            {queueLabel}
          </h2>
          <span className="shrink-0 font-mono text-xs text-slate-600 tabular-nums dark:text-[#94A0B4]">
            {queue.length}
          </span>
        </div>
        {queue.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-600 dark:text-[#94A0B4]">
            Add videos to build your playback queue.
          </p>
        ) : (
          <div className="max-h-[460px] divide-y divide-slate-200 overflow-y-auto dark:divide-[#222734]">
            {queue.map((item) => {
              const active = item.id === video?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectVideo(item)}
                  className={`flex min-h-[56px] w-full items-center gap-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'text-[#0891B2] dark:text-[#22D3EE]'
                      : 'text-slate-900 hover:text-[#0891B2] dark:text-[#F2F4F8] dark:hover:text-[#22D3EE]'
                  }`}
                >
                  <div className="relative h-10 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-900 dark:bg-black">
                    {item.thumbnailDataUrl && (
                      <img
                        src={item.thumbnailDataUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{item.title}</div>
                    <div className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-[#94A0B4]">
                      {formatDuration(item.durationSec)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </aside>
    </div>
  );
}
