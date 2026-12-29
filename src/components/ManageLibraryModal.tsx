import { useState } from 'react';
import {
  EyeOff,
  FileVideo,
  FolderPlus,
  FolderX,
  X,
} from 'lucide-react';
import type { VideoRecord } from '../types';
import { formatDuration } from '../utils/format';

interface ManageLibraryModalProps {
  open: boolean;
  videos: VideoRecord[];
  onClose: () => void;
  onIncludeFolder: () => void;
  onIncludeVideos: () => void;
  onExcludeFolderPick: () => void;
  onExcludeFolderPath: (path: string) => void;
  onExcludeVideo: (id: string) => void;
}

export function ManageLibraryModal({
  open,
  videos,
  onClose,
  onIncludeFolder,
  onIncludeVideos,
  onExcludeFolderPick,
  onExcludeFolderPath,
  onExcludeVideo,
}: ManageLibraryModalProps) {
  const [subMode, setSubMode] = useState<'menu' | 'exclude-folder' | 'exclude-video'>('menu');
  const [folderName, setFolderName] = useState('');

  if (!open) return null;

  const uniqueFolders = Array.from(new Set(videos.map((v) => v.folderPath))).sort();

  const handleClose = () => {
    setSubMode('menu');
    setFolderName('');
    onClose();
  };

  const handleExcludeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    onExcludeFolderPath(folderName.trim());
    setFolderName('');
    handleClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm dark:bg-black/75 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manage video library"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white px-5 pb-6 pt-3 dark:border-[#222734] dark:bg-[#0D0F14] sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300 dark:bg-[#2B3142] sm:hidden" />

        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F2F4F8]">
            {subMode === 'menu'
              ? 'Manage Library'
              : subMode === 'exclude-folder'
              ? 'Exclude Folder'
              : 'Exclude Video'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close menu"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-[#94A0B4] dark:hover:bg-[#151821] dark:hover:text-[#F2F4F8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {subMode === 'menu' && (
          <div className="mt-3 divide-y divide-slate-200 dark:divide-[#222734]">
            <button
              type="button"
              onClick={() => {
                handleClose();
                onIncludeFolder();
              }}
              className="flex min-h-[60px] w-full items-center gap-4 py-3 text-left transition-colors"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0891B2] dark:bg-[#151821] dark:text-[#22D3EE]">
                <FolderPlus className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-[#F2F4F8]">
                  Add / Include Folder
                </div>
                <div className="text-xs text-slate-600 dark:text-[#94A0B4]">
                  Import all MP4 and music videos inside a folder
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                handleClose();
                onIncludeVideos();
              }}
              className="flex min-h-[60px] w-full items-center gap-4 py-3 text-left transition-colors"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0891B2] dark:bg-[#151821] dark:text-[#22D3EE]">
                <FileVideo className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-[#F2F4F8]">
                  Add / Include Videos
                </div>
                <div className="text-xs text-slate-600 dark:text-[#94A0B4]">
                  Pick individual video files from your device
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubMode('exclude-folder')}
              className="flex min-h-[60px] w-full items-center gap-4 py-3 text-left transition-colors"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-red-600 dark:bg-[#151821] dark:text-[#F87171]">
                <FolderX className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-[#F2F4F8]">
                  Exclude Folder
                </div>
                <div className="text-xs text-slate-600 dark:text-[#94A0B4]">
                  Hide all videos from a chosen folder
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubMode('exclude-video')}
              className="flex min-h-[60px] w-full items-center gap-4 py-3 text-left transition-colors"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-red-600 dark:bg-[#151821] dark:text-[#F87171]">
                <EyeOff className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-[#F2F4F8]">
                  Exclude Videos
                </div>
                <div className="text-xs text-slate-600 dark:text-[#94A0B4]">
                  Hide specific videos without deleting them
                </div>
              </div>
            </button>
          </div>
        )}

        {subMode === 'exclude-folder' && (
          <div className="mt-4 space-y-4">
            <button
              type="button"
              onClick={() => {
                handleClose();
                onExcludeFolderPick();
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-900 hover:border-red-400 dark:border-[#222734] dark:bg-[#151821] dark:text-[#F2F4F8] dark:hover:border-[#F87171]/60"
            >
              <FolderX className="h-4 w-4 text-red-600 dark:text-[#F87171]" />
              Pick Folder from Device
            </button>

            <form onSubmit={handleExcludeSubmit} className="space-y-3">
              <label
                className="block text-xs text-slate-600 dark:text-[#94A0B4]"
                htmlFor="exclude-folder-name"
              >
                Or enter a folder name to exclude
              </label>
              <input
                id="exclude-folder-name"
                type="text"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="e.g. Downloads or Screen Recordings"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0891B2] focus:outline-none dark:border-[#222734] dark:bg-black dark:text-[#F2F4F8] dark:placeholder:text-[#647084] dark:focus:border-[#22D3EE]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSubMode('menu')}
                  className="min-h-[44px] flex-1 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:text-slate-900 dark:border-[#222734] dark:text-[#94A0B4] dark:hover:text-[#F2F4F8]"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] flex-1 rounded-xl bg-red-600 text-sm font-semibold text-white hover:opacity-90 dark:bg-[#F87171] dark:text-black"
                >
                  Exclude Folder
                </button>
              </div>
            </form>

            {uniqueFolders.length > 0 && (
              <div className="border-t border-slate-200 pt-3 dark:border-[#222734]">
                <div className="mb-2 text-xs text-slate-600 dark:text-[#94A0B4]">
                  Existing folders in library
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto">
                  {uniqueFolders.map((path) => (
                    <button
                      key={path}
                      type="button"
                      onClick={() => {
                        onExcludeFolderPath(path);
                        handleClose();
                      }}
                      className="flex min-h-[42px] w-full items-center justify-between rounded-lg px-3 text-left text-sm text-slate-900 hover:bg-slate-100 dark:text-[#F2F4F8] dark:hover:bg-[#151821]"
                    >
                      <span className="truncate">{path}</span>
                      <span className="shrink-0 text-xs text-red-600 dark:text-[#F87171]">
                        Exclude
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {subMode === 'exclude-video' && (
          <div className="mt-4">
            {videos.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-600 dark:text-[#94A0B4]">
                No videos are currently in your library to exclude.
              </p>
            ) : (
              <div className="max-h-72 divide-y divide-slate-200 overflow-y-auto dark:divide-[#222734]">
                {videos.map((video) => (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() => {
                      onExcludeVideo(video.id);
                      handleClose();
                    }}
                    className="flex min-h-[52px] w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-[#151821]/60"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900 dark:text-[#F2F4F8]">
                        {video.title}
                      </div>
                      <div className="text-xs text-slate-600 tabular-nums dark:text-[#94A0B4]">
                        {video.folderName} · {formatDuration(video.durationSec)}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-red-600 dark:text-[#F87171]">
                      Exclude
                    </span>
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setSubMode('menu')}
              className="mt-4 min-h-[44px] w-full rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:text-slate-900 dark:border-[#222734] dark:text-[#94A0B4] dark:hover:text-[#F2F4F8]"
            >
              Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
