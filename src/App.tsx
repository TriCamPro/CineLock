/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Library,
  Lock,
  Pause,
  Play,
  Plus,
  Settings as SettingsIcon,
  SkipBack,
  SkipForward,
  TvMinimalPlay,
} from 'lucide-react';
import { LibraryView } from './components/LibraryView';
import { LockScreenMiniPlayer } from './components/LockScreenMiniPlayer';
import { ManageLibraryModal } from './components/ManageLibraryModal';
import { OnboardingScreen } from './components/OnboardingScreen';
import { PlayerView } from './components/PlayerView';
import { SettingsView } from './components/SettingsView';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { useSettings } from './hooks/useSettings';
import {
  collectFilesFromDirectoryHandle,
  deleteDirectoryHandle,
  deleteVideoById,
  getAllDirectoryHandles,
  getAllVideoRecords,
  getVideoBlob,
  ingestFiles,
  saveDirectoryHandle,
} from './storage/videoStore';
import type { AppView, VideoRecord } from './types';
import { isFolderExcluded, isVideoFile, normalizeFolderPath } from './utils/format';

interface DirectoryPickerWindow extends Window {
  showDirectoryPicker?: (options?: { mode?: 'read' }) => Promise<FileSystemDirectoryHandle>;
}

export default function App() {
  const {
    settings,
    update,
    addIncludedFolder,
    removeIncludedFolder,
    addIncludedVideoIds,
    addExcludedFolder,
    removeExcludedFolder,
    excludeVideoId,
    unexcludeVideoId,
    cycleRepeatMode,
  } = useSettings();

  const isOnline = useOnlineStatus();

  const [view, setView] = useState<AppView>('library');
  const [allVideos, setAllVideos] = useState<VideoRecord[]>([]);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(settings.lastPlayedVideoId);
  const [activeObjectUrl, setActiveObjectUrl] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const [lockScreenOpen, setLockScreenOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const playerSlotRef = useRef<HTMLDivElement | null>(null);
  const lockSlotRef = useRef<HTMLDivElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const excludeFolderInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);

  const [slotStyle, setSlotStyle] = useState<React.CSSProperties>({
    opacity: 0,
    pointerEvents: 'none',
    width: 1,
    height: 1,
    top: -100,
    left: -100,
  });

  const canPiP =
    typeof document !== 'undefined' &&
    Boolean((document as Document & { pictureInPictureEnabled?: boolean }).pictureInPictureEnabled);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const reloadVideosFromDB = useCallback(async () => {
    const records = await getAllVideoRecords();
    records.sort((a, b) => a.title.localeCompare(b.title));
    setAllVideos(records);
  }, []);

  // Load persisted video records on mount
  useEffect(() => {
    void reloadVideosFromDB();
  }, [reloadVideosFromDB]);

  // Apply strict Auto-Search re-scan ONLY when enabled in Settings
  useEffect(() => {
    if (!settings.autoSearchEnabled) return;
    let cancelled = false;

    const rescanLinkedFolders = async () => {
      const handles = await getAllDirectoryHandles();
      if (handles.length === 0 || cancelled) return;

      for (const entry of handles) {
        if (cancelled) break;
        try {
          const permApi = entry.handle as unknown as {
            queryPermission?: (desc: { mode: 'read' }) => Promise<string>;
          };
          const perm = permApi.queryPermission
            ? await permApi.queryPermission({ mode: 'read' })
            : 'denied';
          if (perm !== 'granted') continue;

          const found = await collectFilesFromDirectoryHandle(entry.handle, entry.path);
          if (found.length > 0 && !cancelled) {
            await ingestFiles(found);
            addIncludedFolder({
              id: entry.id,
              name: entry.name,
              path: entry.path,
              addedAt: Date.now(),
              fileCount: found.length,
            });
          }
        } catch {
          // Ignore handles whose browser permission expired
        }
      }
      if (!cancelled) {
        await reloadVideosFromDB();
      }
    };

    void rescanLinkedFolders();
    return () => {
      cancelled = true;
    };
  }, [settings.autoSearchEnabled, addIncludedFolder, reloadVideosFromDB]);

  // Filter visible library according to include/exclude rules
  const visibleVideos = useMemo(() => {
    return allVideos.filter((video) => {
      if (settings.excludedVideoIds.includes(video.id)) return false;
      if (isFolderExcluded(video.folderPath, settings.excludedFolders)) return false;
      return true;
    });
  }, [allVideos, settings.excludedVideoIds, settings.excludedFolders]);

  const activeVideo = useMemo(
    () =>
      visibleVideos.find((v) => v.id === activeVideoId) ??
      allVideos.find((v) => v.id === activeVideoId) ??
      null,
    [visibleVideos, allVideos, activeVideoId]
  );

  // Manage Blob URL lifecycle for the currently active video
  useEffect(() => {
    let revokedUrl: string | null = null;
    let cancelled = false;

    const loadActiveBlob = async () => {
      if (!activeVideoId) {
        setActiveObjectUrl(null);
        return;
      }
      const blob = await getVideoBlob(activeVideoId);
      if (cancelled) return;
      if (!blob) {
        setActiveObjectUrl(null);
        return;
      }
      const url = URL.createObjectURL(blob);
      revokedUrl = url;
      setActiveObjectUrl(url);
      update({ lastPlayedVideoId: activeVideoId });
    };

    void loadActiveBlob();

    return () => {
      cancelled = true;
      if (revokedUrl) {
        URL.revokeObjectURL(revokedUrl);
      }
    };
  }, [activeVideoId, update]);

  // Keep single <video> element visually docked inside active slot without remounting
  useEffect(() => {
    const computeSlot = () => {
      const targetEl = lockScreenOpen
        ? lockSlotRef.current
        : view === 'player'
        ? playerSlotRef.current
        : null;

      if (!targetEl || !activeVideo || settings.audioOnlyMode) {
        setSlotStyle({
          position: 'fixed',
          top: -400,
          left: -400,
          width: 16,
          height: 9,
          opacity: 0,
          pointerEvents: 'none',
        });
        return;
      }

      const rect = targetEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        setSlotStyle({
          position: 'fixed',
          top: -400,
          left: -400,
          width: 16,
          height: 9,
          opacity: 0,
          pointerEvents: 'none',
        });
        return;
      }

      setSlotStyle({
        position: 'fixed',
        top: Math.round(rect.top),
        left: Math.round(rect.left),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        borderRadius: lockScreenOpen ? 16 : 16,
        opacity: 1,
        zIndex: lockScreenOpen ? 60 : 20,
        pointerEvents: 'auto',
      });
    };

    computeSlot();
    const raf = requestAnimationFrame(computeSlot);
    const ro = new ResizeObserver(computeSlot);
    if (playerSlotRef.current) ro.observe(playerSlotRef.current);
    if (lockSlotRef.current) ro.observe(lockSlotRef.current);
    window.addEventListener('resize', computeSlot);
    window.addEventListener('scroll', computeSlot, true);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', computeSlot);
      window.removeEventListener('scroll', computeSlot, true);
    };
  }, [view, lockScreenOpen, activeVideo, settings.audioOnlyMode]);

  // Playback handlers
  const handleSelectVideo = useCallback((video: VideoRecord) => {
    setActiveVideoId(video.id);
    setView('player');
    setCurrentTime(0);
    setDuration(video.durationSec || 0);
  }, []);

  const handleTogglePlay = useCallback(() => {
    const el = videoElRef.current;
    if (!el || !activeObjectUrl) return;
    if (el.paused) {
      void el.play().catch(() => {
        showToast('Tap play again to start audio/video playback.');
      });
    } else {
      el.pause();
    }
  }, [activeObjectUrl, showToast]);

  const handleSeek = useCallback((timeSec: number) => {
    const el = videoElRef.current;
    if (!el) return;
    const target = Math.max(0, Math.min(timeSec, Number.isFinite(el.duration) ? el.duration : timeSec));
    el.currentTime = target;
    setCurrentTime(target);
  }, []);

  const handleSkip = useCallback(
    (direction: -1 | 1) => {
      if (visibleVideos.length === 0) return;
      const idx = visibleVideos.findIndex((v) => v.id === activeVideoId);
      if (idx === -1) {
        setActiveVideoId(visibleVideos[0].id);
        return;
      }
      const nextIdx = (idx + direction + visibleVideos.length) % visibleVideos.length;
      setActiveVideoId(visibleVideos[nextIdx].id);
    },
    [visibleVideos, activeVideoId]
  );

  const handleEnded = useCallback(() => {
    const el = videoElRef.current;
    if (settings.repeatMode === 'one' && el) {
      el.currentTime = 0;
      void el.play().catch(() => {});
      return;
    }
    if (visibleVideos.length === 0) return;
    const idx = visibleVideos.findIndex((v) => v.id === activeVideoId);
    if (idx === -1) return;

    if (idx < visibleVideos.length - 1) {
      setActiveVideoId(visibleVideos[idx + 1].id);
    } else if (settings.repeatMode === 'all') {
      setActiveVideoId(visibleVideos[0].id);
    } else {
      setIsPlaying(false);
    }
  }, [settings.repeatMode, visibleVideos, activeVideoId]);

  const handleRequestPiP = useCallback(async () => {
    const el = videoElRef.current as (HTMLVideoElement & {
      requestPictureInPicture?: () => Promise<PictureInPictureWindow>;
    }) | null;
    if (!el || !el.requestPictureInPicture) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await el.requestPictureInPicture();
      }
    } catch {
      showToast('Floating mini player is unavailable in this browser.');
    }
  }, [showToast]);

  // Auto-play when switching tracks
  useEffect(() => {
    const el = videoElRef.current;
    if (!el || !activeObjectUrl) return;
    el.load();
    void el.play().catch(() => {
      // Browser may block autoplay before user gesture
    });
  }, [activeObjectUrl]);

  // Media Session API for real Samsung A30 / Android lock-screen notifications
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (!activeVideo) {
      navigator.mediaSession.metadata = null;
      return;
    }

    const artwork: MediaImage[] = activeVideo.thumbnailDataUrl
      ? [{ src: activeVideo.thumbnailDataUrl, sizes: '480x270', type: 'image/jpeg' }]
      : [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }];

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: activeVideo.title,
        artist: activeVideo.folderName,
        album: 'CineLock Offline',
        artwork,
      });
    } catch {
      // Ignore metadata errors on older WebViews
    }

    const safeSet = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Action unsupported
      }
    };

    safeSet('play', () => void videoElRef.current?.play());
    safeSet('pause', () => videoElRef.current?.pause());
    safeSet('previoustrack', () => handleSkip(-1));
    safeSet('nexttrack', () => handleSkip(1));
    safeSet('seekto', (details) => {
      if (details.seekTime !== undefined) {
        handleSeek(details.seekTime);
      }
    });
    safeSet('seekbackward', (details) => {
      const offset = details.seekOffset ?? 10;
      handleSeek((videoElRef.current?.currentTime ?? 0) - offset);
    });
    safeSet('seekforward', (details) => {
      const offset = details.seekOffset ?? 10;
      handleSeek((videoElRef.current?.currentTime ?? 0) + offset);
    });
  }, [activeVideo, handleSkip, handleSeek]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [isPlaying]);

  // Folder & File Import Flows
  const handleIncludeFolder = useCallback(async () => {
    const win = window as DirectoryPickerWindow;
    if (win.showDirectoryPicker) {
      try {
        const handle = await win.showDirectoryPicker({ mode: 'read' });
        const folderPath = normalizeFolderPath(handle.name);
        if (isFolderExcluded(folderPath, settings.excludedFolders)) {
          showToast(`"${folderPath}" is currently excluded.`);
          return;
        }
        setIsImporting(true);
        const collected = await collectFilesFromDirectoryHandle(handle, folderPath);
        if (collected.length === 0) {
          setIsImporting(false);
          showToast('No video files found in that folder.');
          return;
        }
        const saved = await ingestFiles(collected, (done, total) => {
          setImportProgress({ done, total });
        });
        const handleId = `dir_${folderPath.toLowerCase()}`;
        await saveDirectoryHandle({
          id: handleId,
          name: handle.name,
          path: folderPath,
          handle,
        });
        addIncludedFolder({
          id: handleId,
          name: handle.name,
          path: folderPath,
          addedAt: Date.now(),
          fileCount: saved.length,
        });
        await reloadVideosFromDB();
        setIsImporting(false);
        setImportProgress(null);
        showToast(`Added ${saved.length} video${saved.length === 1 ? '' : 's'} from ${handle.name}.`);
        return;
      } catch (err) {
        setIsImporting(false);
        setImportProgress(null);
        // User canceled dialog — do not fall back
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }
    folderInputRef.current?.click();
  }, [settings.excludedFolders, addIncludedFolder, reloadVideosFromDB, showToast]);

  const handleFolderInputChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const fileList = Array.from(e.target.files ?? []);
      e.target.value = '';
      if (fileList.length === 0) return;

      const entries = fileList
        .filter(isVideoFile)
        .map((file) => {
          const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath ?? '';
          const parts = rel.split('/');
          const folderPath = parts.length > 1 ? parts.slice(0, -1).join('/') : 'Added Folder';
          return { file, folderPath, source: 'folder' as const };
        });

      if (entries.length === 0) {
        showToast('No supported video files found in that folder.');
        return;
      }

      setIsImporting(true);
      const saved = await ingestFiles(entries, (done, total) => {
        setImportProgress({ done, total });
      });

      const rootFolder = entries[0].folderPath.split('/')[0] || 'Added Folder';
      addIncludedFolder({
        id: `dir_${rootFolder.toLowerCase()}`,
        name: rootFolder,
        path: rootFolder,
        addedAt: Date.now(),
        fileCount: saved.length,
      });

      await reloadVideosFromDB();
      setIsImporting(false);
      setImportProgress(null);
      showToast(`Imported ${saved.length} video${saved.length === 1 ? '' : 's'}.`);
    },
    [addIncludedFolder, reloadVideosFromDB, showToast]
  );

  const handleIncludeVideos = useCallback(() => {
    filesInputRef.current?.click();
  }, []);

  const handleFilesInputChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const fileList = Array.from(e.target.files ?? []).filter(isVideoFile);
      e.target.value = '';
      if (fileList.length === 0) return;

      setIsImporting(true);
      const saved = await ingestFiles(
        fileList.map((file) => ({
          file,
          folderPath: 'Added Videos',
          source: 'file' as const,
        })),
        (done, total) => setImportProgress({ done, total })
      );
      addIncludedVideoIds(saved.map((v) => v.id));
      await reloadVideosFromDB();
      setIsImporting(false);
      setImportProgress(null);
      showToast(`Added ${saved.length} video${saved.length === 1 ? '' : 's'}.`);
    },
    [addIncludedVideoIds, reloadVideosFromDB, showToast]
  );

  const handleExcludeFolderPick = useCallback(async () => {
    const win = window as DirectoryPickerWindow;
    if (win.showDirectoryPicker) {
      try {
        const handle = await win.showDirectoryPicker({ mode: 'read' });
        addExcludedFolder(handle.name);
        showToast(`Excluded folder "${handle.name}".`);
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }
    excludeFolderInputRef.current?.click();
  }, [addExcludedFolder, showToast]);

  const handleExcludeFolderInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? []);
      e.target.value = '';
      if (files.length === 0) return;
      const rel = (files[0] as File & { webkitRelativePath?: string }).webkitRelativePath ?? '';
      const rootFolder = rel.split('/')[0];
      if (rootFolder) {
        addExcludedFolder(rootFolder);
        showToast(`Excluded folder "${rootFolder}".`);
      }
    },
    [addExcludedFolder, showToast]
  );

  const handleRemoveIncludedFolder = useCallback(
    async (id: string) => {
      removeIncludedFolder(id);
      await deleteDirectoryHandle(id);
    },
    [removeIncludedFolder]
  );

  const handleClearLibrary = useCallback(async () => {
    for (const v of allVideos) {
      await deleteVideoById(v.id);
    }
    const handles = await getAllDirectoryHandles();
    for (const h of handles) {
      await deleteDirectoryHandle(h.id);
    }
    setAllVideos([]);
    setActiveVideoId(null);
    setActiveObjectUrl(null);
    setIsPlaying(false);
    update({
      includedFolders: [],
      includedVideoIds: [],
      excludedFolders: [],
      excludedVideoIds: [],
      lastPlayedVideoId: null,
    });
    showToast('Cleared local library and rules.');
  }, [allVideos, update, showToast]);

  const handleOpenLockDisplay = useCallback(() => {
    if (!settings.lockScreenMiniEnabled) {
      showToast('Enable "Lock screen mini display" in Settings.');
      return;
    }
    setLockScreenOpen(true);
  }, [settings.lockScreenMiniEnabled, showToast]);

  // First-launch Onboarding Flow
  if (!settings.onboardingCompleted) {
    return (
      <>
        <input
          ref={folderInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => void handleFolderInputChange(e)}
          {...({ webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        />
        <input
          ref={excludeFolderInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleExcludeFolderInputChange}
          {...({ webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        />
        <OnboardingScreen
          settings={settings}
          isImporting={isImporting}
          importProgress={importProgress}
          onRequestFilesAccess={() => {
            // Permission intent acknowledged; proceed to folder choices
          }}
          onIncludeFolder={() => void handleIncludeFolder()}
          onExcludeFolder={(path) => {
            if (path) {
              addExcludedFolder(path);
              showToast(`Excluded "${path}".`);
            } else {
              void handleExcludeFolderPick();
            }
          }}
          onComplete={() => update({ onboardingCompleted: true })}
        />
        {toastMessage && (
          <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-[#222734] bg-[#151821] px-4 py-2.5 text-sm text-[#F2F4F8]">
            {toastMessage}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-black text-[#F2F4F8]">
      {/* Hidden native pickers for offline local file & folder access */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => void handleFolderInputChange(e)}
        {...({ webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
      />
      <input
        ref={excludeFolderInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleExcludeFolderInputChange}
        {...({ webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
      />
      <input
        ref={filesInputRef}
        type="file"
        multiple
        accept="video/*,.mp4,.m4v,.webm,.mov,.mkv,.avi,.3gp"
        className="hidden"
        onChange={(e) => void handleFilesInputChange(e)}
      />

      {/* Persistent <video> element — never unmounts across views or lock screen */}
      <video
        ref={videoElRef}
        src={activeObjectUrl ?? undefined}
        playsInline
        muted={isMuted}
        disableRemotePlayback={settings.externalCutoffEnabled}
        controls={false}
        onClick={handleTogglePlay}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setCurrentTime(el.currentTime);
          if (
            typeof navigator !== 'undefined' &&
            'mediaSession' in navigator &&
            Number.isFinite(el.duration) &&
            el.duration > 0
          ) {
            try {
              navigator.mediaSession.setPositionState({
                duration: el.duration,
                playbackRate: el.playbackRate,
                position: Math.min(el.currentTime, el.duration),
              });
            } catch {
              // Ignore
            }
          }
        }}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0) {
            setDuration(dur);
          }
        }}
        onEnded={handleEnded}
        style={slotStyle}
        className="bg-black object-contain"
      />

      {/* Strict 3-Zone Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#222734] bg-black/90 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-element wordmark */}
          <button
            type="button"
            onClick={() => setView('library')}
            className="font-display text-lg font-semibold tracking-tight text-[#F2F4F8] whitespace-nowrap shrink-0"
          >
            CineLock
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav className="hidden items-center gap-6 text-sm font-medium text-[#94A0B4] md:flex">
            <button
              type="button"
              onClick={() => setView('library')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#F2F4F8] ${
                view === 'library' ? 'text-[#22D3EE]' : ''
              }`}
            >
              Library
            </button>
            <button
              type="button"
              onClick={() => setView('player')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#F2F4F8] ${
                view === 'player' ? 'text-[#22D3EE]' : ''
              }`}
            >
              Player
            </button>
            <button
              type="button"
              onClick={handleOpenLockDisplay}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#F2F4F8]"
            >
              Lock Display
            </button>
            <button
              type="button"
              onClick={() => setView('settings')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#F2F4F8] ${
                view === 'settings' ? 'text-[#22D3EE]' : ''
              }`}
            >
              Settings
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setManageOpen(true)}
              aria-label="Add or exclude folders and videos"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#22D3EE] px-4 text-xs font-semibold text-black transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {view === 'library' && (
          <LibraryView
            videos={visibleVideos}
            activeVideoId={activeVideoId}
            isPlaying={isPlaying}
            isImporting={isImporting}
            importProgress={importProgress}
            onSelectVideo={handleSelectVideo}
            onExcludeVideo={(id) => {
              excludeVideoId(id);
              showToast('Video excluded. Restore anytime in Settings.');
            }}
            onOpenManage={() => setManageOpen(true)}
            onIncludeFolder={() => void handleIncludeFolder()}
            onIncludeVideos={handleIncludeVideos}
          />
        )}

        {view === 'player' && (
          <PlayerView
            video={activeVideo}
            queue={visibleVideos}
            isPlaying={isPlaying}
            isMuted={isMuted}
            currentTime={currentTime}
            duration={duration}
            repeatMode={settings.repeatMode}
            audioOnlyMode={settings.audioOnlyMode}
            lockScreenMiniEnabled={settings.lockScreenMiniEnabled}
            canPiP={canPiP}
            onBack={() => setView('library')}
            onSelectVideo={handleSelectVideo}
            onTogglePlay={handleTogglePlay}
            onToggleMute={() => setIsMuted((m) => !m)}
            onPrev={() => handleSkip(-1)}
            onNext={() => handleSkip(1)}
            onCycleRepeat={cycleRepeatMode}
            onToggleAudioOnly={() => update({ audioOnlyMode: !settings.audioOnlyMode })}
            onSeek={handleSeek}
            onOpenLockDisplay={handleOpenLockDisplay}
            onRequestPiP={() => void handleRequestPiP()}
            videoSlotRef={playerSlotRef}
          />
        )}

        {view === 'settings' && (
          <SettingsView
            settings={settings}
            allVideos={allVideos}
            onToggleExternalCutoff={(enabled) => {
              update({ externalCutoffEnabled: enabled });
              showToast(
                enabled
                  ? 'External connections and casting blocked.'
                  : 'External cutoff disabled.'
              );
            }}
            onToggleAutoSearch={(enabled) => {
              update({ autoSearchEnabled: enabled });
              showToast(
                enabled ? 'Auto-search turned on.' : 'Auto-search turned off.'
              );
            }}
            onToggleLockScreenMini={(enabled) => {
              update({ lockScreenMiniEnabled: enabled });
              if (!enabled) setLockScreenOpen(false);
            }}
            onRemoveIncludedFolder={(id) => void handleRemoveIncludedFolder(id)}
            onRemoveExcludedFolder={removeExcludedFolder}
            onUnexcludeVideo={unexcludeVideoId}
            onRerunOnboarding={() => update({ onboardingCompleted: false })}
            onClearLibrary={() => void handleClearLibrary()}
          />
        )}
      </main>

      {/* Mobile Floating + Button on Library */}
      {view === 'library' && (
        <button
          type="button"
          onClick={() => setManageOpen(true)}
          aria-label="Add or exclude folders and videos"
          className={`fixed right-4 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#22D3EE] text-black shadow-lg shadow-black/50 transition-transform active:scale-95 sm:hidden ${
            activeVideo ? 'bottom-[132px]' : 'bottom-20'
          }`}
        >
          <Plus className="h-6 w-6 stroke-[2.5]" />
        </button>
      )}

      {/* Persistent Background Mini-Player Bar (when browsing Library or Settings) */}
      {activeVideo && view !== 'player' && !lockScreenOpen && (
        <div className="fixed bottom-14 left-0 right-0 z-30 border-t border-[#222734] bg-[#0D0F14]/95 backdrop-blur-md md:bottom-0">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setView('player')}
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
            >
              <div className="h-10 w-16 shrink-0 overflow-hidden rounded-lg bg-black">
                {activeVideo.thumbnailDataUrl ? (
                  <img
                    src={activeVideo.thumbnailDataUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[#22D3EE]">
                    <TvMinimalPlay className="h-4 w-4" />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-[#F2F4F8]">
                  {activeVideo.title}
                </div>
                <div className="truncate text-xs text-[#94A0B4]">
                  {activeVideo.folderName} · Background audio
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              {settings.lockScreenMiniEnabled && (
                <button
                  type="button"
                  onClick={handleOpenLockDisplay}
                  aria-label="Open Lock Screen Mini Display"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#94A0B4] hover:bg-[#151821] hover:text-[#22D3EE]"
                >
                  <Lock className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSkip(-1)}
                aria-label="Previous video"
                className="hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#F2F4F8] hover:bg-[#151821] sm:flex"
              >
                <SkipBack className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#22D3EE] text-black"
              >
                {isPlaying ? (
                  <Pause className="h-5 w-5 fill-current" />
                ) : (
                  <Play className="h-5 w-5 translate-x-0.5 fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleSkip(1)}
                aria-label="Next video"
                className="hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#F2F4F8] hover:bg-[#151821] sm:flex"
              >
                <SkipForward className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Primary"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#222734] bg-black/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid h-14 grid-cols-4 items-center">
          <button
            type="button"
            onClick={() => setView('library')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              view === 'library' ? 'text-[#22D3EE]' : 'text-[#94A0B4]'
            }`}
          >
            <Library className="h-5 w-5" />
            Library
          </button>
          <button
            type="button"
            onClick={() => setView('player')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              view === 'player' ? 'text-[#22D3EE]' : 'text-[#94A0B4]'
            }`}
          >
            <TvMinimalPlay className="h-5 w-5" />
            Player
          </button>
          <button
            type="button"
            onClick={handleOpenLockDisplay}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              lockScreenOpen ? 'text-[#22D3EE]' : 'text-[#94A0B4]'
            }`}
          >
            <Lock className="h-5 w-5" />
            Lock
          </button>
          <button
            type="button"
            onClick={() => setView('settings')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              view === 'settings' ? 'text-[#22D3EE]' : 'text-[#94A0B4]'
            }`}
          >
            <SettingsIcon className="h-5 w-5" />
            Settings
          </button>
        </div>
      </nav>

      {/* Lock Screen Mini Display Overlay */}
      {lockScreenOpen && (
        <LockScreenMiniPlayer
          video={activeVideo}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          repeatMode={settings.repeatMode}
          audioOnlyMode={settings.audioOnlyMode}
          canPiP={canPiP}
          onTogglePlay={handleTogglePlay}
          onPrev={() => handleSkip(-1)}
          onNext={() => handleSkip(1)}
          onCycleRepeat={cycleRepeatMode}
          onSeek={handleSeek}
          onRequestPiP={() => void handleRequestPiP()}
          onUnlock={() => setLockScreenOpen(false)}
          videoSlotRef={lockSlotRef}
        />
      )}

      {/* + Add / Exclude Management Modal */}
      <ManageLibraryModal
        open={manageOpen}
        videos={visibleVideos}
        onClose={() => setManageOpen(false)}
        onIncludeFolder={() => void handleIncludeFolder()}
        onIncludeVideos={handleIncludeVideos}
        onExcludeFolderPick={() => void handleExcludeFolderPick()}
        onExcludeFolderPath={(path) => {
          addExcludedFolder(path);
          showToast(`Excluded folder "${path}".`);
        }}
        onExcludeVideo={(id) => {
          excludeVideoId(id);
          showToast('Video excluded. Restore anytime in Settings.');
        }}
      />

      {/* Offline state notice (real navigator.onLine state) */}
      {!isOnline && !lockScreenOpen && (
        <div className="fixed left-4 bottom-20 z-40 rounded-lg border border-[#222734] bg-[#0D0F14] px-3 py-1.5 text-xs text-[#94A0B4] md:bottom-4">
          Offline mode — playing from local storage
        </div>
      )}

      {/* Feedback Toast */}
      {toastMessage && (
        <div className="fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-xl border border-[#222734] bg-[#151821] px-4 py-2.5 text-xs font-medium text-[#F2F4F8] shadow-xl whitespace-nowrap">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
