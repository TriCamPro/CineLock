import { useEffect, useState } from 'react';
import {
  Check,
  EyeOff,
  Info,
  ListPlus,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Playlist, VideoRecord } from '../types';
import { formatBytes, formatDuration } from '../utils/format';

interface VideoActionSheetProps {
  video: VideoRecord | null;
  playlists: Playlist[];
  onClose: () => void;
  onPlay: (video: VideoRecord) => void;
  onAddToPlaylist: (playlistId: string, videoId: string) => void;
  onCreatePlaylistAndAdd: (name: string, videoId: string) => void;
  onRenameVideo: (id: string, newTitle: string) => void;
  onExcludeVideo: (id: string) => void;
  onRemoveVideo: (id: string) => void;
}

export function VideoActionSheet({
  video,
  playlists,
  onClose,
  onPlay,
  onAddToPlaylist,
  onCreatePlaylistAndAdd,
  onRenameVideo,
  onExcludeVideo,
  onRemoveVideo,
}: VideoActionSheetProps) {
  const [mode, setMode] = useState<'menu' | 'playlist' | 'info'>('menu');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [titleDraft, setTitleDraft] = useState('');

  useEffect(() => {
    if (video) {
      setMode('menu');
      setNewPlaylistName('');
      setTitleDraft(video.title);
    }
  }, [video]);

  if (!video) return null;

  const handleClose = () => {
    setMode('menu');
    onClose();
  };

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;
    onCreatePlaylistAndAdd(trimmed, video.id);
    setNewPlaylistName('');
    handleClose();
  };

  const handleSaveRename = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = titleDraft.trim();
    if (!trimmed) return;
    onRenameVideo(video.id, trimmed);
    handleClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm dark:bg-black/75 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Actions for ${video.title}`}
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white px-5 pb-6 pt-3 dark:border-[#222734] dark:bg-[#0D0F14] sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300 dark:bg-[#2B3142] sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate font-display text-base font-semibold text-slate-900 dark:text-[#F2F4F8]">
              {mode === 'menu'
                ? video.title
                : mode === 'playlist'
                ? 'Add to Playlist'
                : 'Rename & Video Info'}
            </h2>
            {mode === 'menu' && (
              <p className="mt-0.5 text-xs text-slate-600 tabular-nums dark:text-[#94A0B4]">
                {video.folderName} · {formatDuration(video.durationSec)} · {formatBytes(video.sizeBytes)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close actions"
            className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-[#94A0B4] dark:hover:bg-[#151821] dark:hover:text-[#F2F4F8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {mode === 'menu' && (
          <div className="mt-3 divide-y divide-slate-200 dark:divide-[#222734]">
            <button
              type="button"
              onClick={() => {
                onPlay(video);
                handleClose();
              }}
              className="flex min-h-[54px] w-full items-center gap-3.5 py-2.5 text-left"
            >
              <Play className="h-5 w-5 shrink-0 text-[#0891B2] dark:text-[#22D3EE]" />
              <span className="text-sm font-medium text-slate-900 dark:text-[#F2F4F8]">
                Play now
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMode('playlist')}
              className="flex min-h-[54px] w-full items-center gap-3.5 py-2.5 text-left"
            >
              <ListPlus className="h-5 w-5 shrink-0 text-[#0891B2] dark:text-[#22D3EE]" />
              <span className="text-sm font-medium text-slate-900 dark:text-[#F2F4F8]">
                Add to Playlist
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMode('info')}
              className="flex min-h-[54px] w-full items-center gap-3.5 py-2.5 text-left"
            >
              <Info className="h-5 w-5 shrink-0 text-slate-500 dark:text-[#94A0B4]" />
              <span className="text-sm font-medium text-slate-900 dark:text-[#F2F4F8]">
                Rename / View Info
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onExcludeVideo(video.id);
                handleClose();
              }}
              className="flex min-h-[54px] w-full items-center gap-3.5 py-2.5 text-left"
            >
              <EyeOff className="h-5 w-5 shrink-0 text-slate-500 dark:text-[#94A0B4]" />
              <span className="text-sm font-medium text-slate-900 dark:text-[#F2F4F8]">
                Hide (Exclude from Library)
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onRemoveVideo(video.id);
                handleClose();
              }}
              className="flex min-h-[54px] w-full items-center gap-3.5 py-2.5 text-left"
            >
              <Trash2 className="h-5 w-5 shrink-0 text-red-600 dark:text-[#F87171]" />
              <span className="text-sm font-medium text-red-600 dark:text-[#F87171]">
                Remove from library
              </span>
            </button>
          </div>
        )}

        {mode === 'playlist' && (
          <div className="mt-4 space-y-4">
            <form onSubmit={handleCreatePlaylist} className="flex gap-2">
              <input
                type="text"
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                placeholder="New playlist name"
                aria-label="New playlist name"
                className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0891B2] focus:outline-none dark:border-[#222734] dark:bg-black dark:text-[#F2F4F8] dark:placeholder:text-[#647084] dark:focus:border-[#22D3EE]"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-[#0891B2] px-4 text-sm font-semibold text-white hover:opacity-90 dark:bg-[#22D3EE] dark:text-black"
              >
                <Plus className="h-4 w-4" />
                Create
              </button>
            </form>

            {playlists.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-600 dark:text-[#94A0B4]">
                No playlists yet. Create one above to add this video.
              </p>
            ) : (
              <div className="max-h-60 divide-y divide-slate-200 overflow-y-auto dark:divide-[#222734]">
                {playlists.map((pl) => {
                  const alreadyIn = pl.videoIds.includes(video.id);
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      disabled={alreadyIn}
                      onClick={() => {
                        onAddToPlaylist(pl.id, video.id);
                        handleClose();
                      }}
                      className="flex min-h-[50px] w-full items-center justify-between gap-3 py-2 text-left disabled:opacity-60"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-900 dark:text-[#F2F4F8]">
                          {pl.name}
                        </div>
                        <div className="text-xs text-slate-600 tabular-nums dark:text-[#94A0B4]">
                          {pl.videoIds.length} {pl.videoIds.length === 1 ? 'video' : 'videos'}
                        </div>
                      </div>
                      {alreadyIn ? (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#0891B2] dark:text-[#22D3EE]">
                          <Check className="h-3.5 w-3.5" />
                          Added
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs font-medium text-[#0891B2] dark:text-[#22D3EE]">
                          Add
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMode('menu')}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:text-slate-900 dark:border-[#222734] dark:text-[#94A0B4] dark:hover:text-[#F2F4F8]"
            >
              Back
            </button>
          </div>
        )}

        {mode === 'info' && (
          <div className="mt-4 space-y-4">
            <form onSubmit={handleSaveRename} className="space-y-2.5">
              <label
                htmlFor="video-rename-input"
                className="block text-xs font-medium text-slate-600 dark:text-[#94A0B4]"
              >
                Display title
              </label>
              <input
                id="video-rename-input"
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-[#0891B2] focus:outline-none dark:border-[#222734] dark:bg-black dark:text-[#F2F4F8] dark:focus:border-[#22D3EE]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setMode('menu')}
                  className="min-h-[44px] flex-1 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:text-slate-900 dark:border-[#222734] dark:text-[#94A0B4] dark:hover:text-[#F2F4F8]"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] flex-1 rounded-xl bg-[#0891B2] text-sm font-semibold text-white hover:opacity-90 dark:bg-[#22D3EE] dark:text-black"
                >
                  Save Title
                </button>
              </div>
            </form>

            <div className="space-y-2 border-t border-slate-200 pt-3 text-xs dark:border-[#222734]">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500 dark:text-[#94A0B4]">File name</span>
                <span className="truncate font-mono text-slate-900 dark:text-[#F2F4F8]">
                  {video.fileName}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500 dark:text-[#94A0B4]">Folder</span>
                <span className="truncate text-slate-900 dark:text-[#F2F4F8]">
                  {video.folderPath}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500 dark:text-[#94A0B4]">Duration</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-[#F2F4F8]">
                  {formatDuration(video.durationSec)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500 dark:text-[#94A0B4]">File size</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-[#F2F4F8]">
                  {formatBytes(video.sizeBytes)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500 dark:text-[#94A0B4]">Format</span>
                <span className="font-mono text-slate-900 dark:text-[#F2F4F8]">
                  {video.mimeType || 'video/mp4'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
