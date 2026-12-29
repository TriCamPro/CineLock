import {
  ArrowLeft,
  Headphones,
  Lock,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RepeatMode, VideoRecord } from '../types';
import { formatDuration } from '../utils/format';
import { Skimmer } from './Skimmer';

interface PlayerViewProps {
  video: VideoRecord | null;
  queue: VideoRecord[];
  isPlaying: boolean;
  isMuted: boolean;
  currentTime: number;
  duration: number;
  repeatMode: RepeatMode;
  audioOnlyMode: boolean;
  lockScreenMiniEnabled: boolean;
  canPiP: boolean;
  onBack: () => void;
  onSelectVideo: (video: VideoRecord) => void;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onPrev: () => void;
  onNext: () => void;
  onCycleRepeat: () => void;
  onToggleAudioOnly: () => void;
  onSeek: (timeSec: number) => void;
  onOpenLockDisplay: () => void;
  onRequestPiP: () => void;
  videoSlotRef: React.RefObject<HTMLDivElement | null>;
}

export function PlayerView({
  video,
  queue,
  isPlaying,
  isMuted,
  currentTime,
  duration,
  repeatMode,
  audioOnlyMode,
  lockScreenMiniEnabled,
  canPiP,
  onBack,
  onSelectVideo,
  onTogglePlay,
  onToggleMute,
  onPrev,
  onNext,
  onCycleRepeat,
  onToggleAudioOnly,
  onSeek,
  onOpenLockDisplay,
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
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-medium text-[#94A0B4] transition-colors hover:bg-[#0D0F14] hover:text-[#F2F4F8] whitespace-nowrap"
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
                  ? 'border-[#22D3EE] bg-[#22D3EE]/10 text-[#22D3EE]'
                  : 'border-[#222734] bg-[#0D0F14] text-[#94A0B4] hover:text-[#F2F4F8]'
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
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#222734] bg-[#0D0F14] text-[#94A0B4] hover:text-[#22D3EE]"
              >
                <PictureInPicture2 className="h-4 w-4" />
              </button>
            )}

            {lockScreenMiniEnabled && (
              <button
                type="button"
                onClick={onOpenLockDisplay}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#22D3EE] px-3.5 text-xs font-semibold text-black hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <Lock className="h-3.5 w-3.5" />
                Lock display
              </button>
            )}
          </div>
        </div>

        {/* Persistent Video Slot */}
        <div
          ref={videoSlotRef}
          className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[#222734] bg-black"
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

        {/* Info + Transport */}
        <div className="rounded-2xl border border-[#222734] bg-[#0D0F14] p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="truncate font-display text-xl font-semibold text-[#F2F4F8]">
                {video ? video.title : 'Nothing playing'}
              </h1>
              <p className="mt-1 text-sm text-[#94A0B4]">
                {video ? `${video.folderName} · ${video.fileName}` : 'Pick a track to start'}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#94A0B4] hover:bg-[#151821] hover:text-[#F2F4F8]"
            >
              {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
          </div>

          <div className="mt-5">
            <Skimmer currentTime={currentTime} duration={duration} onSeek={onSeek} />
          </div>

          <div className="mt-4 flex items-center justify-center gap-4 sm:gap-7">
            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={repeatLabel}
              title={repeatLabel}
              className={`flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl transition-colors ${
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
              className="flex h-16 w-16 items-center justify-center rounded-full bg-[#22D3EE] text-black transition-transform active:scale-95 disabled:opacity-35"
            >
              {isPlaying ? (
                <Pause className="h-7 w-7 fill-current" />
              ) : (
                <Play className="h-7 w-7 translate-x-0.5 fill-current" />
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

            <div className="min-w-[48px] text-center font-mono text-xs text-[#94A0B4]">
              {repeatMode === 'one' ? '1x' : repeatMode === 'all' ? 'All' : 'Off'}
            </div>
          </div>
        </div>
      </div>

      {/* Desktop / Stacked Up Next Queue */}
      <aside className="rounded-2xl border border-[#222734] bg-[#0D0F14] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-[#F2F4F8]">Up next</h2>
          <span className="font-mono text-xs text-[#94A0B4] tabular-nums">{queue.length}</span>
        </div>
        {queue.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#94A0B4]">
            Add videos to build your playback queue.
          </p>
        ) : (
          <div className="max-h-[460px] divide-y divide-[#222734] overflow-y-auto">
            {queue.map((item) => {
              const active = item.id === video?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectVideo(item)}
                  className={`flex min-h-[56px] w-full items-center gap-3 py-2.5 text-left transition-colors ${
                    active ? 'text-[#22D3EE]' : 'text-[#F2F4F8] hover:text-[#22D3EE]'
                  }`}
                >
                  <div className="relative h-10 w-16 shrink-0 overflow-hidden rounded-lg bg-black">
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
                    <div className="font-mono text-[11px] text-[#94A0B4] tabular-nums">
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
