/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Library,
  ListMusic,
  Lock,
  Pause,
  Play,
  Plus,
  Settings as SettingsIcon,
  SkipBack,
  SkipForward,
  TvMinimalPlay,
} from 'lucide-react';
import { BlackoutOverlay } from './components/BlackoutOverlay';
import { BrandMark } from './components/BrandMark';
import { LibraryView } from './components/LibraryView';
import { LockScreenMiniPlayer } from './components/LockScreenMiniPlayer';
import { ManageLibraryModal } from './components/ManageLibraryModal';
import { OnboardingScreen } from './components/OnboardingScreen';
import { PlaylistsView } from './components/PlaylistsView';
import { PlayerView } from './components/PlayerView';
import { SettingsView } from './components/SettingsView';
import { SleepTimerModal } from './components/SleepTimerMenu';
import { VideoActionSheet } from './components/VideoActionSheet';
import { useBackgroundPlayback } from './hooks/useBackgroundPlayback';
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
  renameVideoRecord,
  saveDirectoryHandle,
} from './storage/videoStore';
import type { AppView, SleepTimerMode, VideoRecord } from './types';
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
    removeVideoFromAllReferences,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    addVideoToPlaylist,
    removeVideoFromPlaylist,
    reorderPlaylistVideos,
    cycleRepeatMode,
    toggleShuffle,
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
  const [blackoutOpen, setBlackoutOpen] = useState(false);
  const [isDocHidden, setIsDocHidden] = useState(
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [manageOpen, setManageOpen] = useState(false);
  const [actionSheetVideo, setActionSheetVideo] = useState<VideoRecord | null>(null);
  const [sleepTimerOpen, setSleepTimerOpen] = useState(false);
  const [sleepTimerMode, setSleepTimerMode] = useState<SleepTimerMode>('off');
  const [sleepEndTimestamp, setSleepEndTimestamp] = useState<number | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [shuffleOrderIds, setShuffleOrderIds] = useState<string[]>([]);

  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const userWantsPlayRef = useRef(false);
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

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    try {
      if (typeof window === 'undefined' || !window.matchMedia) return true;
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      if (typeof window === 'undefined' || !window.matchMedia) return;
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      const handleChange = (event: MediaQueryListEvent) => {
        setSystemPrefersDark(event.matches);
      };
      setSystemPrefersDark(mql.matches);
      if (mql.addEventListener) {
        mql.addEventListener('change', handleChange);
        return () => mql.removeEventListener('change', handleChange);
      }
      mql.addListener(handleChange);
      return () => mql.removeListener(handleChange);
    } catch {
      return undefined;
    }
  }, []);

  const isDarkTheme =
    settings.themeMode === 'system'
      ? systemPrefersDark
      : settings.themeMode === 'dark';

  // Sync AMOLED Dark Mode vs Light Mode on <html> and browser theme-color
  useEffect(() => {
    try {
      const root = document.documentElement;
      root.classList.toggle('dark', isDarkTheme);
      root.classList.toggle('light', !isDarkTheme);
      const bg = isDarkTheme ? '#000000' : '#F4F6FA';
      root.style.backgroundColor = bg;
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', bg);
      }
    } catch {
      // Ignore DOM sync errors
    }
  }, [isDarkTheme]);

  const reloadVideosFromDB = useCallback(async () => {
    try {
      const records = await getAllVideoRecords();
      records.sort((a, b) => a.title.localeCompare(b.title));
      setAllVideos(records);
    } catch {
      setAllVideos([]);
    }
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

  const activePlaylist = useMemo(
    () => settings.playlists.find((p) => p.id === settings.activePlaylistId) ?? null,
    [settings.playlists, settings.activePlaylistId]
  );

  // Active playback queue: current playlist if playing from one, otherwise all visible videos
  const baseQueue = useMemo(() => {
    if (activePlaylist) {
      const byId = new Map(allVideos.map((v) => [v.id, v]));
      const plVideos = activePlaylist.videoIds
        .map((id) => byId.get(id))
        .filter((v): v is VideoRecord => Boolean(v));
      if (plVideos.length > 0) return plVideos;
    }
    return visibleVideos;
  }, [activePlaylist, allVideos, visibleVideos]);

  // Build deterministic shuffled queue order when Shuffle is enabled
  const buildShuffledIds = useCallback((items: VideoRecord[], currentId: string | null) => {
    const rest = items.map((v) => v.id).filter((id) => id !== currentId);
    for (let i = rest.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    return currentId && items.some((v) => v.id === currentId) ? [currentId, ...rest] : rest;
  }, []);

  useEffect(() => {
    if (!settings.shuffleEnabled) {
      setShuffleOrderIds([]);
      return;
    }
    setShuffleOrderIds((prev) => {
      const validIds = new Set(baseQueue.map((v) => v.id));
      const kept = prev.filter((id) => validIds.has(id));
      if (kept.length === baseQueue.length && kept.length > 0) {
        return kept;
      }
      return buildShuffledIds(baseQueue, activeVideoId);
    });
  }, [settings.shuffleEnabled, baseQueue, activeVideoId, buildShuffledIds]);

  const activeQueue = useMemo(() => {
    if (!settings.shuffleEnabled || shuffleOrderIds.length === 0) return baseQueue;
    const byId = new Map(baseQueue.map((v) => [v.id, v]));
    const ordered = shuffleOrderIds
      .map((id) => byId.get(id))
      .filter((v): v is VideoRecord => Boolean(v));
    return ordered.length > 0 ? ordered : baseQueue;
  }, [settings.shuffleEnabled, shuffleOrderIds, baseQueue]);

  const activeQueueLabel = activePlaylist
    ? activePlaylist.name
    : settings.shuffleEnabled
    ? 'Up next (Shuffled)'
    : 'Up next';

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

  // Track background visibility so video rendering & UI timers pause while backgrounded
  useEffect(() => {
    const handleVisibility = () => {
      const hidden = Boolean(document.hidden);
      setIsDocHidden(hidden);
      if (!hidden && videoElRef.current) {
        setCurrentTime(videoElRef.current.currentTime || 0);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Keep single <video> element visually docked inside active slot without remounting
  useEffect(() => {
    const computeSlot = () => {
      const targetEl = lockScreenOpen
        ? lockSlotRef.current
        : view === 'player'
        ? playerSlotRef.current
        : null;

      if (!targetEl || !activeVideo || settings.audioOnlyMode || blackoutOpen || isDocHidden) {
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
  }, [view, lockScreenOpen, blackoutOpen, isDocHidden, activeVideo, settings.audioOnlyMode]);

  // Playback handlers
  const handleSelectVideo = useCallback(
    (video: VideoRecord, fromPlaylistId?: string | null) => {
      userWantsPlayRef.current = true;
      if (fromPlaylistId !== undefined) {
        update({ activePlaylistId: fromPlaylistId });
      }
      setActiveVideoId(video.id);
      setView('player');
      setCurrentTime(0);
      setDuration(video.durationSec || 0);
    },
    [update]
  );

  const handleSelectFromLibrary = useCallback(
    (video: VideoRecord) => {
      handleSelectVideo(video, null);
    },
    [handleSelectVideo]
  );

  const handlePlayFromPlaylist = useCallback(
    (playlistId: string, video: VideoRecord, forceShuffle = false) => {
      if (forceShuffle) {
        update({ shuffleEnabled: true, activePlaylistId: playlistId });
        const pl = settings.playlists.find((p) => p.id === playlistId);
        if (pl) {
          const byId = new Map(allVideos.map((v) => [v.id, v]));
          const items = pl.videoIds
            .map((id) => byId.get(id))
            .filter((v): v is VideoRecord => Boolean(v));
          setShuffleOrderIds(buildShuffledIds(items, video.id));
        }
      }
      handleSelectVideo(video, playlistId);
    },
    [update, settings.playlists, allVideos, buildShuffledIds, handleSelectVideo]
  );

  const handleExplicitPlay = useCallback(() => {
    const el = videoElRef.current;
    if (!el || !activeObjectUrl) return;
    userWantsPlayRef.current = true;
    void el.play().catch(() => {
      showToast('Tap play again to start audio/video playback.');
    });
  }, [activeObjectUrl, showToast]);

  const handleExplicitPause = useCallback(() => {
    userWantsPlayRef.current = false;
    videoElRef.current?.pause();
    setIsPlaying(false);
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = 'paused';
      } catch {
        // Ignore restricted WebView error
      }
    }
  }, []);

  const handleTogglePlay = useCallback(() => {
    const el = videoElRef.current;
    if (!el || !activeObjectUrl) return;
    if (el.paused) {
      handleExplicitPlay();
    } else {
      handleExplicitPause();
    }
  }, [activeObjectUrl, handleExplicitPlay, handleExplicitPause]);

  const handleSeek = useCallback((timeSec: number) => {
    const el = videoElRef.current;
    if (!el) return;
    const target = Math.max(0, Math.min(timeSec, Number.isFinite(el.duration) ? el.duration : timeSec));
    el.currentTime = target;
    setCurrentTime(target);
    if (
      typeof navigator !== 'undefined' &&
      'mediaSession' in navigator &&
      Number.isFinite(el.duration) &&
      el.duration > 0
    ) {
      try {
        navigator.mediaSession.setPositionState({
          duration: el.duration,
          playbackRate: el.playbackRate || 1,
          position: Math.min(target, el.duration),
        });
      } catch {
        // Ignore position state errors
      }
    }
  }, []);

  const handleSeekRelative = useCallback(
    (deltaSec: number) => {
      const el = videoElRef.current;
      if (!el) return;
      handleSeek((el.currentTime || 0) + deltaSec);
    },
    [handleSeek]
  );

  // Sleep Timer countdown handler
  const handleSelectSleepTimer = useCallback(
    (mode: SleepTimerMode) => {
      setSleepTimerMode(mode);
      if (mode === 'off') {
        setSleepEndTimestamp(null);
        setSleepRemainingSec(null);
        showToast('Sleep timer turned off.');
      } else if (mode === 'end_of_video') {
        setSleepEndTimestamp(null);
        setSleepRemainingSec(null);
        showToast('Playback will pause when this video finishes.');
      } else {
        const mins = Number(mode);
        setSleepEndTimestamp(Date.now() + mins * 60 * 1000);
        setSleepRemainingSec(mins * 60);
        showToast(`Sleep timer set for ${mins} minutes.`);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!sleepEndTimestamp || sleepTimerMode === 'off' || sleepTimerMode === 'end_of_video') {
      return;
    }
    const expire = () => {
      setSleepTimerMode('off');
      setSleepEndTimestamp(null);
      setSleepRemainingSec(null);
      handleExplicitPause();
      showToast('Sleep timer ended — playback paused.');
    };

    const remainingMs = sleepEndTimestamp - Date.now();
    if (remainingMs <= 0) {
      expire();
      return;
    }

    // While backgrounded, use a single timeout instead of ticking UI state every second
    if (isDocHidden) {
      const timeoutId = window.setTimeout(expire, remainingMs);
      return () => window.clearTimeout(timeoutId);
    }

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((sleepEndTimestamp - Date.now()) / 1000));
      setSleepRemainingSec(remaining);
      if (remaining <= 0) {
        expire();
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [sleepEndTimestamp, sleepTimerMode, isDocHidden, handleExplicitPause, showToast]);

  const handleSkip = useCallback(
    (direction: -1 | 1) => {
      if (activeQueue.length === 0) return;
      userWantsPlayRef.current = true;
      const idx = activeQueue.findIndex((v) => v.id === activeVideoId);
      if (idx === -1) {
        setActiveVideoId(activeQueue[0].id);
        return;
      }
      const nextIdx = (idx + direction + activeQueue.length) % activeQueue.length;
      setActiveVideoId(activeQueue[nextIdx].id);
    },
    [activeQueue, activeVideoId]
  );

  const handlePreviousTrack = useCallback(() => {
    const el = videoElRef.current;
    if (el && el.currentTime > 3) {
      handleSeek(0);
      if (el.paused && userWantsPlayRef.current) {
        void el.play().catch(() => {});
      }
      return;
    }
    handleSkip(-1);
  }, [handleSeek, handleSkip]);

  const handleNextTrack = useCallback(() => {
    handleSkip(1);
  }, [handleSkip]);

  const handleEnded = useCallback(() => {
    // Sleep timer: pause cleanly at end of current video
    if (sleepTimerMode === 'end_of_video') {
      setSleepTimerMode('off');
      setSleepEndTimestamp(null);
      setSleepRemainingSec(null);
      handleExplicitPause();
      showToast('Sleep timer ended — playback paused.');
      return;
    }

    const el = videoElRef.current;
    if (settings.repeatMode === 'one' && el) {
      userWantsPlayRef.current = true;
      el.currentTime = 0;
      void el.play().catch(() => {});
      return;
    }
    if (activeQueue.length === 0) {
      userWantsPlayRef.current = false;
      setIsPlaying(false);
      return;
    }
    const idx = activeQueue.findIndex((v) => v.id === activeVideoId);
    if (idx === -1) {
      userWantsPlayRef.current = false;
      setIsPlaying(false);
      return;
    }

    if (idx < activeQueue.length - 1) {
      userWantsPlayRef.current = true;
      setActiveVideoId(activeQueue[idx + 1].id);
    } else if (settings.repeatMode === 'all') {
      userWantsPlayRef.current = true;
      setActiveVideoId(activeQueue[0].id);
    } else {
      userWantsPlayRef.current = false;
      setIsPlaying(false);
    }
  }, [sleepTimerMode, handleExplicitPause, showToast, settings.repeatMode, activeQueue, activeVideoId]);

  const handleRemoveVideoFromLibrary = useCallback(
    async (id: string) => {
      if (activeVideoId === id) {
        const idx = activeQueue.findIndex((v) => v.id === id);
        const replacement =
          activeQueue.length > 1
            ? activeQueue[(idx + 1) % activeQueue.length]
            : null;
        if (replacement && replacement.id !== id) {
          setActiveVideoId(replacement.id);
        } else {
          handleExplicitPause();
          setActiveVideoId(null);
          setActiveObjectUrl(null);
        }
      }
      await deleteVideoById(id);
      removeVideoFromAllReferences(id);
      await reloadVideosFromDB();
      showToast('Removed video from library.');
    },
    [activeVideoId, activeQueue, handleExplicitPause, removeVideoFromAllReferences, reloadVideosFromDB, showToast]
  );

  const handleRenameVideo = useCallback(
    async (id: string, newTitle: string) => {
      await renameVideoRecord(id, newTitle);
      await reloadVideosFromDB();
      showToast(`Renamed to "${newTitle}".`);
    },
    [reloadVideosFromDB, showToast]
  );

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

  // Enforce Media Session API, Wake Lock, silent audio keep-alive & background resume
  const {
    syncMediaSession,
    syncPositionState,
    setPlaybackState,
    startSilentKeepAlive,
    acquireWakeLock,
    releaseWakeLock,
  } = useBackgroundPlayback({
    videoRef: videoElRef,
    activeVideo,
    isPlaying,
    userWantsPlayRef,
    onPreviousTrack: handlePreviousTrack,
    onNextTrack: handleNextTrack,
    onSeek: handleSeek,
    onExplicitPause: handleExplicitPause,
    onExplicitPlay: handleExplicitPlay,
  });

  // Request Screen Wake Lock while blackout lock overlay is active so Android doesn't suspend session
  useEffect(() => {
    if (blackoutOpen) {
      void acquireWakeLock();
      const handleVisibility = () => {
        if (document.visibilityState === 'visible') {
          void acquireWakeLock();
        }
      };
      document.addEventListener('visibilitychange', handleVisibility);
      return () => {
        document.removeEventListener('visibilitychange', handleVisibility);
        if (!userWantsPlayRef.current) {
          void releaseWakeLock();
        }
      };
    }
  }, [blackoutOpen, acquireWakeLock, releaseWakeLock]);

  // Auto-play when switching tracks
  useEffect(() => {
    const el = videoElRef.current;
    if (!el || !activeObjectUrl) return;
    el.load();
    if (userWantsPlayRef.current) {
      void el.play().catch(() => {
        // Browser may block autoplay before user gesture
      });
    }
  }, [activeObjectUrl]);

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
    <div className="min-h-screen bg-[#F4F6FA] text-slate-900 transition-colors duration-200 dark:bg-black dark:text-[#F2F4F8]">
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
        preload="auto"
        playsInline
        muted={isMuted}
        disableRemotePlayback={settings.externalCutoffEnabled}
        controls={false}
        onClick={handleTogglePlay}
        onPlay={() => {
          setIsPlaying(true);
          startSilentKeepAlive();
          void acquireWakeLock();
          syncMediaSession();
          setPlaybackState('playing');
          syncPositionState();
        }}
        onPause={(e) => {
          const el = e.currentTarget;
          // If Android WebView auto-paused while hidden/screen-locked without user pausing, resume it
          if (document.visibilityState === 'hidden' && userWantsPlayRef.current && !el.ended) {
            window.setTimeout(() => {
              if (userWantsPlayRef.current && el.paused && !el.ended) {
                void el.play().catch(() => {});
              }
            }, 80);
            setPlaybackState('playing');
            syncPositionState();
            return;
          }
          setIsPlaying(false);
          setPlaybackState('paused');
          syncPositionState();
        }}
        onTimeUpdate={(e) => {
          // Never push continuous MediaSession position updates on timeupdate (Android interpolates natively).
          // Also skip React UI progress re-renders while the app is backgrounded.
          if (document.hidden) return;
          setCurrentTime(e.currentTarget.currentTime);
        }}
        onSeeked={(e) => {
          const el = e.currentTarget;
          if (!document.hidden) {
            setCurrentTime(el.currentTime);
          }
          syncPositionState(el.currentTime, true);
        }}
        onRateChange={() => {
          syncPositionState(undefined, true);
        }}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0) {
            setDuration(dur);
          }
          syncMediaSession();
          syncPositionState(undefined, true);
        }}
        onEnded={handleEnded}
        style={slotStyle}
        className="bg-black object-contain"
      />

      {/* Strict 3-Zone Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md transition-colors duration-200 pt-safe dark:border-[#222734] dark:bg-black/90">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Brand icon + wordmark */}
          <button
            type="button"
            onClick={() => setView('library')}
            className="inline-flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-[#F2F4F8]"
          >
            <BrandMark size={26} />
            <span>CineLock</span>
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex dark:text-[#94A0B4]">
            <button
              type="button"
              onClick={() => setView('library')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-[#F2F4F8] ${
                view === 'library' ? 'text-[#0891B2] dark:text-[#22D3EE]' : ''
              }`}
            >
              Library
            </button>
            <button
              type="button"
              onClick={() => setView('playlists')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-[#F2F4F8] ${
                view === 'playlists' ? 'text-[#0891B2] dark:text-[#22D3EE]' : ''
              }`}
            >
              Playlists
            </button>
            <button
              type="button"
              onClick={() => setView('player')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-[#F2F4F8] ${
                view === 'player' ? 'text-[#0891B2] dark:text-[#22D3EE]' : ''
              }`}
            >
              Player
            </button>
            <button
              type="button"
              onClick={handleOpenLockDisplay}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-[#F2F4F8]"
            >
              Lock Display
            </button>
            <button
              type="button"
              onClick={() => setView('settings')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-[#F2F4F8] ${
                view === 'settings' ? 'text-[#0891B2] dark:text-[#22D3EE]' : ''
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
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0891B2] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 dark:bg-[#22D3EE] dark:text-black"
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
            onSelectVideo={handleSelectFromLibrary}
            onLongPressVideo={(video) => setActionSheetVideo(video)}
            onOpenManage={() => setManageOpen(true)}
            onIncludeFolder={() => void handleIncludeFolder()}
            onIncludeVideos={handleIncludeVideos}
          />
        )}

        {view === 'playlists' && (
          <PlaylistsView
            playlists={settings.playlists}
            videos={allVideos}
            activePlaylistId={settings.activePlaylistId}
            activeVideoId={activeVideoId}
            onCreatePlaylist={(name) => {
              const pl = createPlaylist(name);
              if (pl) showToast(`Created playlist "${pl.name}".`);
            }}
            onRenamePlaylist={(id, name) => {
              renamePlaylist(id, name);
              showToast(`Renamed playlist to "${name}".`);
            }}
            onDeletePlaylist={(id) => {
              deletePlaylist(id);
              showToast('Deleted playlist.');
            }}
            onAddVideoToPlaylist={(playlistId, videoId) => {
              addVideoToPlaylist(playlistId, videoId);
              showToast('Added video to playlist.');
            }}
            onRemoveVideoFromPlaylist={(playlistId, videoId) => {
              removeVideoFromPlaylist(playlistId, videoId);
              showToast('Removed video from playlist.');
            }}
            onReorderPlaylist={reorderPlaylistVideos}
            onPlayFromPlaylist={handlePlayFromPlaylist}
          />
        )}

        {view === 'player' && (
          <PlayerView
            video={activeVideo}
            queue={activeQueue}
            queueLabel={activeQueueLabel}
            isPlaying={isPlaying}
            isMuted={isMuted}
            currentTime={currentTime}
            duration={duration}
            repeatMode={settings.repeatMode}
            shuffleEnabled={settings.shuffleEnabled}
            sleepTimerMode={sleepTimerMode}
            sleepRemainingSec={sleepRemainingSec}
            audioOnlyMode={settings.audioOnlyMode}
            lockScreenMiniEnabled={settings.lockScreenMiniEnabled}
            canPiP={canPiP}
            onBack={() => setView('library')}
            onSelectVideo={(video) => handleSelectVideo(video)}
            onTogglePlay={handleTogglePlay}
            onToggleMute={() => setIsMuted((m) => !m)}
            onPrev={() => handleSkip(-1)}
            onNext={() => handleSkip(1)}
            onSeekRelative={handleSeekRelative}
            onCycleRepeat={cycleRepeatMode}
            onToggleShuffle={() => {
              toggleShuffle();
              showToast(!settings.shuffleEnabled ? 'Shuffle on.' : 'Shuffle off.');
            }}
            onOpenSleepTimer={() => setSleepTimerOpen(true)}
            onToggleAudioOnly={() => update({ audioOnlyMode: !settings.audioOnlyMode })}
            onSeek={handleSeek}
            onOpenLockDisplay={handleOpenLockDisplay}
            onOpenBlackout={() => setBlackoutOpen(true)}
            onRequestPiP={() => void handleRequestPiP()}
            videoSlotRef={playerSlotRef}
          />
        )}

        {view === 'settings' && (
          <SettingsView
            settings={settings}
            allVideos={allVideos}
            systemPrefersDark={systemPrefersDark}
            onChangeThemeMode={(themeMode) => update({ themeMode })}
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
      {view === 'library' && !blackoutOpen && (
        <button
          type="button"
          onClick={() => setManageOpen(true)}
          aria-label="Add or exclude folders and videos"
          className={`fixed right-4 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0891B2] text-white shadow-lg shadow-black/25 transition-transform active:scale-95 dark:bg-[#22D3EE] dark:text-black dark:shadow-black/50 sm:hidden ${
            activeVideo ? 'bottom-[132px]' : 'bottom-20'
          }`}
        >
          <Plus className="h-6 w-6 stroke-[2.5]" />
        </button>
      )}

      {/* Persistent Background Mini-Player Bar (when browsing Library or Settings) */}
      {activeVideo && view !== 'player' && !lockScreenOpen && !blackoutOpen && (
        <div className="fixed bottom-14 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md transition-colors duration-200 dark:border-[#222734] dark:bg-[#0D0F14]/95 md:bottom-0">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setView('player')}
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
            >
              <div className="h-10 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-900 dark:bg-black">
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
                <div className="truncate text-sm font-semibold text-slate-900 dark:text-[#F2F4F8]">
                  {activeVideo.title}
                </div>
                <div className="truncate text-xs text-slate-600 dark:text-[#94A0B4]">
                  {activeVideo.folderName} · Background audio
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setBlackoutOpen(true)}
                aria-label="Black out screen while playing"
                title="Screen Lock / Blackout"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 hover:text-[#0891B2] dark:text-[#94A0B4] dark:hover:bg-[#151821] dark:hover:text-[#22D3EE]"
              >
                <Lock className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleSkip(-1)}
                aria-label="Previous video"
                className="hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-900 hover:bg-slate-100 dark:text-[#F2F4F8] dark:hover:bg-[#151821] sm:flex"
              >
                <SkipBack className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#0891B2] text-white dark:bg-[#22D3EE] dark:text-black"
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
                className="hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-900 hover:bg-slate-100 dark:text-[#F2F4F8] dark:hover:bg-[#151821] sm:flex"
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
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md transition-colors duration-200 pb-safe dark:border-[#222734] dark:bg-black/95 md:hidden"
      >
        <div className="grid h-14 grid-cols-4 items-center">
          <button
            type="button"
            onClick={() => setView('library')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              view === 'library'
                ? 'text-[#0891B2] dark:text-[#22D3EE]'
                : 'text-slate-500 dark:text-[#94A0B4]'
            }`}
          >
            <Library className="h-5 w-5" />
            Library
          </button>
          <button
            type="button"
            onClick={() => setView('playlists')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              view === 'playlists'
                ? 'text-[#0891B2] dark:text-[#22D3EE]'
                : 'text-slate-500 dark:text-[#94A0B4]'
            }`}
          >
            <ListMusic className="h-5 w-5" />
            Playlists
          </button>
          <button
            type="button"
            onClick={() => setView('player')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              view === 'player'
                ? 'text-[#0891B2] dark:text-[#22D3EE]'
                : 'text-slate-500 dark:text-[#94A0B4]'
            }`}
          >
            <TvMinimalPlay className="h-5 w-5" />
            Player
          </button>
          <button
            type="button"
            onClick={() => setView('settings')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              view === 'settings'
                ? 'text-[#0891B2] dark:text-[#22D3EE]'
                : 'text-slate-500 dark:text-[#94A0B4]'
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
          shuffleEnabled={settings.shuffleEnabled}
          sleepTimerMode={sleepTimerMode}
          sleepRemainingSec={sleepRemainingSec}
          audioOnlyMode={settings.audioOnlyMode}
          canPiP={canPiP}
          onTogglePlay={handleTogglePlay}
          onPrev={() => handleSkip(-1)}
          onNext={() => handleSkip(1)}
          onSeekRelative={handleSeekRelative}
          onCycleRepeat={cycleRepeatMode}
          onToggleShuffle={toggleShuffle}
          onOpenSleepTimer={() => setSleepTimerOpen(true)}
          onSeek={handleSeek}
          onRequestPiP={() => void handleRequestPiP()}
          onUnlock={() => setLockScreenOpen(false)}
          videoSlotRef={lockSlotRef}
        />
      )}

      {/* Long-Press Video Action Sheet */}
      <VideoActionSheet
        video={actionSheetVideo}
        playlists={settings.playlists}
        onClose={() => setActionSheetVideo(null)}
        onPlay={handleSelectFromLibrary}
        onAddToPlaylist={(playlistId, videoId) => {
          addVideoToPlaylist(playlistId, videoId);
          showToast('Added to playlist.');
        }}
        onCreatePlaylistAndAdd={(name, videoId) => {
          const pl = createPlaylist(name, [videoId]);
          if (pl) showToast(`Added to new playlist "${pl.name}".`);
        }}
        onRenameVideo={(id, title) => void handleRenameVideo(id, title)}
        onExcludeVideo={(id) => {
          excludeVideoId(id);
          showToast('Video hidden. Restore anytime in Settings.');
        }}
        onRemoveVideo={(id) => void handleRemoveVideoFromLibrary(id)}
      />

      {/* Sleep Timer Modal */}
      <SleepTimerModal
        open={sleepTimerOpen}
        mode={sleepTimerMode}
        remainingSec={sleepRemainingSec}
        onSelect={handleSelectSleepTimer}
        onClose={() => setSleepTimerOpen(false)}
      />

      {/* Pure #000000 AMOLED Screen Blackout Overlay */}
      <BlackoutOverlay active={blackoutOpen} onUnlock={() => setBlackoutOpen(false)} />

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
      {!isOnline && !lockScreenOpen && !blackoutOpen && (
        <div className="fixed left-4 bottom-20 z-40 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 shadow-sm dark:border-[#222734] dark:bg-[#0D0F14] dark:text-[#94A0B4] md:bottom-4">
          Offline mode — playing from local storage
        </div>
      )}

      {/* Feedback Toast */}
      {toastMessage && !blackoutOpen && (
        <div className="fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-900 shadow-xl whitespace-nowrap dark:border-[#222734] dark:bg-[#151821] dark:text-[#F2F4F8]">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
