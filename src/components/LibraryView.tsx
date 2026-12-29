import { useState } from 'react';
import {
  EyeOff,
  FileVideo,
  FolderPlus,
  Play,
  Plus,
  Search,
  Video,
} from 'lucide-react';
import type { VideoRecord } from '../types';
import { formatBytes, formatDuration } from '../utils/format';

interface LibraryViewProps {
  videos: VideoRecord[];
  activeVideoId: string | null;
  isPlaying: boolean;
  isImporting: boolean;
  importProgress: { done: number; total: number } | null;
  onSelectVideo: (video: VideoRecord) => void;
  onExcludeVideo: (id: string) => void;
  onOpenManage: () => void;
  onIncludeFolder: () => void;
  onIncludeVideos: () => void;
}

export function LibraryView({
  videos,
  activeVideoId,
  isPlaying,
  isImporting,
  importProgress,
  onSelectVideo,
  onExcludeVideo,
  onOpenManage,
  onIncludeFolder,
  onIncludeVideos,
}: LibraryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [folderFilter, setFolderFilter] = useState<string>('ALL');

  const folderNames = Array.from(new Set(videos.map((v) => v.folderName))).sort();

  const filtered = videos.filter((video) => {
    const matchesFolder = folderFilter === 'ALL' || video.folderName === folderFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      video.title.toLowerCase().includes(q) ||
      video.folderName.toLowerCase().includes(q);
    return matchesFolder && matchesQuery;
  });

  return (
    <div className="space-y-6 pb-28">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F2F4F8] sm:text-3xl">
            Video Library
          </h1>
          <p className="mt-1 text-sm text-[#94A0B4] tabular-nums">
            {videos.length} {videos.length === 1 ? 'video' : 'videos'} stored locally for offline playback
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A0B4]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter videos"
              aria-label="Filter videos"
              className="min-h-[44px] w-full rounded-xl border border-[#222734] bg-[#0D0F14] pl-9 pr-3 text-sm text-[#F2F4F8] placeholder:text-[#647084] focus:border-[#22D3EE] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onOpenManage}
            aria-label="Add or exclude folders and videos"
            className="hidden min-h-[44px] items-center gap-1.5 rounded-xl bg-[#22D3EE] px-4 text-sm font-semibold text-black transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 sm:inline-flex"
          >
            <Plus className="h-4 w-4" />
            Add or Exclude
          </button>
        </div>
      </div>

      {isImporting && importProgress && (
        <div className="rounded-xl border border-[#222734] bg-[#0D0F14] px-4 py-3 text-sm text-[#22D3EE] tabular-nums">
          Importing local video files ({importProgress.done} of {importProgress.total})…
        </div>
      )}

      {folderNames.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFolderFilter('ALL')}
            className={`min-h-[40px] rounded-lg px-3.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              folderFilter === 'ALL'
                ? 'bg-[#22D3EE] text-black'
                : 'bg-[#0D0F14] text-[#94A0B4] hover:text-[#F2F4F8]'
            }`}
          >
            All folders
          </button>
          {folderNames.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setFolderFilter(name)}
              className={`min-h-[40px] rounded-lg px-3.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                folderFilter === name
                  ? 'bg-[#22D3EE] text-black'
                  : 'bg-[#0D0F14] text-[#94A0B4] hover:text-[#F2F4F8]'
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      )}

      {videos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#222734] bg-[#0D0F14] px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#151821] text-[#22D3EE]">
            <Video className="h-7 w-7" />
          </div>
          <h2 className="mt-5 font-display text-lg font-semibold text-[#F2F4F8]">
            Your local library is empty
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#94A0B4]">
            Add a folder of music videos or pick MP4 files from your device. Everything stays stored locally inside CineLock for instant offline playback.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onIncludeFolder}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#22D3EE] px-5 text-sm font-semibold text-black hover:opacity-90 whitespace-nowrap"
            >
              <FolderPlus className="h-4 w-4" />
              Add Folder
            </button>
            <button
              type="button"
              onClick={onIncludeVideos}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#222734] bg-[#151821] px-5 text-sm font-medium text-[#F2F4F8] hover:border-[#22D3EE]/50 whitespace-nowrap"
            >
              <FileVideo className="h-4 w-4" />
              Add Videos
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#222734] bg-[#0D0F14] px-6 py-12 text-center text-sm text-[#94A0B4]">
          No videos match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((video) => {
            const isActive = video.id === activeVideoId;
            return (
              <div
                key={video.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border transition-colors ${
                  isActive
                    ? 'border-[#22D3EE]/70 bg-[#151821]'
                    : 'border-[#222734] bg-[#0D0F14] hover:border-[#353C4E]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectVideo(video)}
                  className="relative aspect-video w-full overflow-hidden bg-black text-left focus-visible:outline-2 focus-visible:outline-[#22D3EE]"
                >
                  {video.thumbnailDataUrl ? (
                    <img
                      src={video.thumbnailDataUrl}
                      alt={video.title}
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0D111A] to-black">
                      <FileVideo className="h-9 w-9 text-[#3C455A]" />
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <div className="absolute bottom-2.5 right-2.5 rounded-md bg-black/80 px-2 py-0.5 font-mono text-[11px] font-medium text-[#F2F4F8] tabular-nums">
                    {formatDuration(video.durationSec)}
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-black/75 text-[#22D3EE]">
                      <Play className="h-5 w-5 translate-x-0.5 fill-current" />
                    </div>
                  </div>
                </button>

                <div className="flex items-start justify-between gap-2 p-3.5">
                  <button
                    type="button"
                    onClick={() => onSelectVideo(video)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div
                      className={`truncate font-display text-[15px] font-semibold ${
                        isActive ? 'text-[#22D3EE]' : 'text-[#F2F4F8]'
                      }`}
                    >
                      {video.title}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-[#94A0B4] tabular-nums">
                      <span className="truncate">{video.folderName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0">{formatBytes(video.sizeBytes)}</span>
                      {isActive && isPlaying && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="shrink-0 text-[#22D3EE]">Playing</span>
                        </>
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onExcludeVideo(video.id)}
                    aria-label={`Exclude ${video.title}`}
                    title="Exclude video"
                    className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-[#94A0B4] transition-colors hover:bg-black/40 hover:text-[#F87171]"
                  >
                    <EyeOff className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
