import { useState } from 'react';
import {
  EyeOff,
  FileVideo,
  FolderX,
  FolderPlus,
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manage video library"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-[#222734] bg-[#0D0F14] px-5 pb-6 pt-3 sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#2B3142] sm:hidden" />

        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[#F2F4F8]">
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
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#94A0B4] transition-colors hover:bg-[#151821] hover:text-[#F2F4F8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {subMode === 'menu' && (
          <div className="mt-3 divide-y divide-[#222734]">
            <button
              type="button"
              onClick={() => {
                handleClose();
                onIncludeFolder();
              }}
              className="flex min-h-[60px] w-full items-center gap-4 py-3 text-left transition-colors hover:text-[#22D3EE]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#151821] text-[#22D3EE]">
                <FolderPlus className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#F2F4F8]">Add / Include Folder</div>
                <div className="text-xs text-[#94A0B4]">Import all MP4 and music videos inside a folder</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                handleClose();
                onIncludeVideos();
              }}
              className="flex min-h-[60px] w-full items-center gap-4 py-3 text-left transition-colors hover:text-[#22D3EE]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#151821] text-[#22D3EE]">
                <FileVideo className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#F2F4F8]">Add / Include Videos</div>
                <div className="text-xs text-[#94A0B4]">Pick individual video files from your device</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubMode('exclude-folder')}
              className="flex min-h-[60px] w-full items-center gap-4 py-3 text-left transition-colors"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#151821] text-[#F87171]">
                <FolderX className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#F2F4F8]">Exclude Folder</div>
                <div className="text-xs text-[#94A0B4]">Hide all videos from a chosen folder</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubMode('exclude-video')}
              className="flex min-h-[60px] w-full items-center gap-4 py-3 text-left transition-colors"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#151821] text-[#F87171]">
                <EyeOff className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#F2F4F8]">Exclude Videos</div>
                <div className="text-xs text-[#94A0B4]">Hide specific videos without deleting them</div>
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
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#222734] bg-[#151821] px-4 text-sm font-medium text-[#F2F4F8] hover:border-[#F87171]/60"
            >
              <FolderX className="h-4 w-4 text-[#F87171]" />
              Pick Folder from Device
            </button>

            <form onSubmit={handleExcludeSubmit} className="space-y-3">
              <label className="block text-xs text-[#94A0B4]" htmlFor="exclude-folder-name">
                Or enter a folder name to exclude
              </label>
              <input
                id="exclude-folder-name"
                type="text"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="e.g. Downloads or Screen Recordings"
                className="min-h-[44px] w-full rounded-xl border border-[#222734] bg-black px-3.5 text-sm text-[#F2F4F8] placeholder:text-[#647084] focus:border-[#22D3EE] focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSubMode('menu')}
                  className="min-h-[44px] flex-1 rounded-xl border border-[#222734] text-sm font-medium text-[#94A0B4] hover:text-[#F2F4F8]"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] flex-1 rounded-xl bg-[#F87171] text-sm font-semibold text-black hover:opacity-90"
                >
                  Exclude Folder
                </button>
              </div>
            </form>

            {uniqueFolders.length > 0 && (
              <div className="border-t border-[#222734] pt-3">
                <div className="mb-2 text-xs text-[#94A0B4]">Existing folders in library</div>
                <div className="max-h-40 space-y-1 overflow-y-auto">
                  {uniqueFolders.map((path) => (
                    <button
                      key={path}
                      type="button"
                      onClick={() => {
                        onExcludeFolderPath(path);
                        handleClose();
                      }}
                      className="flex min-h-[42px] w-full items-center justify-between rounded-lg px-3 text-left text-sm text-[#F2F4F8] hover:bg-[#151821]"
                    >
                      <span className="truncate">{path}</span>
                      <span className="shrink-0 text-xs text-[#F87171]">Exclude</span>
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
              <p className="py-6 text-center text-sm text-[#94A0B4]">
                No videos are currently in your library to exclude.
              </p>
            ) : (
              <div className="max-h-72 divide-y divide-[#222734] overflow-y-auto">
                {videos.map((video) => (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() => {
                      onExcludeVideo(video.id);
                      handleClose();
                    }}
                    className="flex min-h-[52px] w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-[#151821]/60"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#F2F4F8]">
                        {video.title}
                      </div>
                      <div className="text-xs text-[#94A0B4] tabular-nums">
                        {video.folderName} · {formatDuration(video.durationSec)}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-[#F87171]">Exclude</span>
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setSubMode('menu')}
              className="mt-4 min-h-[44px] w-full rounded-xl border border-[#222734] text-sm font-medium text-[#94A0B4] hover:text-[#F2F4F8]"
            >
              Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
