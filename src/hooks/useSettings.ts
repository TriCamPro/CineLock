import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type FolderEntry,
  type Playlist,
  type RepeatMode,
} from '../types';
import { normalizeFolderPath } from '../utils/format';

const SETTINGS_KEY = 'cinelock_settings_v1';

function readSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const themeMode =
      parsed.themeMode === 'system' || parsed.themeMode === 'dark' || parsed.themeMode === 'light'
        ? parsed.themeMode
        : 'system';
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      themeMode,
      includedFolders: Array.isArray(parsed.includedFolders) ? parsed.includedFolders : [],
      includedVideoIds: Array.isArray(parsed.includedVideoIds) ? parsed.includedVideoIds : [],
      excludedFolders: Array.isArray(parsed.excludedFolders) ? parsed.excludedFolders : [],
      excludedVideoIds: Array.isArray(parsed.excludedVideoIds) ? parsed.excludedVideoIds : [],
      playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(() => readSettings());

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota issues
    }
  }, [settings]);

  const update = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const addIncludedFolder = useCallback((entry: FolderEntry) => {
    setSettings((prev) => {
      const cleanPath = normalizeFolderPath(entry.path);
      const exists = prev.includedFolders.some(
        (f) => normalizeFolderPath(f.path).toLowerCase() === cleanPath.toLowerCase()
      );
      if (exists) {
        return {
          ...prev,
          includedFolders: prev.includedFolders.map((f) =>
            normalizeFolderPath(f.path).toLowerCase() === cleanPath.toLowerCase()
              ? { ...f, fileCount: entry.fileCount }
              : f
          ),
        };
      }
      return {
        ...prev,
        includedFolders: [...prev.includedFolders, { ...entry, path: cleanPath }],
      };
    });
  }, []);

  const removeIncludedFolder = useCallback((id: string) => {
    setSettings((prev) => ({
      ...prev,
      includedFolders: prev.includedFolders.filter((f) => f.id !== id),
    }));
  }, []);

  const addIncludedVideoIds = useCallback((ids: string[]) => {
    setSettings((prev) => ({
      ...prev,
      includedVideoIds: Array.from(new Set([...prev.includedVideoIds, ...ids])),
    }));
  }, []);

  const removeIncludedVideoId = useCallback((id: string) => {
    setSettings((prev) => ({
      ...prev,
      includedVideoIds: prev.includedVideoIds.filter((item) => item !== id),
    }));
  }, []);

  const addExcludedFolder = useCallback((rawPath: string) => {
    const clean = normalizeFolderPath(rawPath);
    if (!clean) return;
    setSettings((prev) => {
      const lower = clean.toLowerCase();
      if (prev.excludedFolders.some((f) => f.toLowerCase() === lower)) {
        return prev;
      }
      return {
        ...prev,
        excludedFolders: [...prev.excludedFolders, clean],
      };
    });
  }, []);

  const removeExcludedFolder = useCallback((path: string) => {
    setSettings((prev) => ({
      ...prev,
      excludedFolders: prev.excludedFolders.filter((f) => f !== path),
    }));
  }, []);

  const excludeVideoId = useCallback((id: string) => {
    setSettings((prev) => {
      if (prev.excludedVideoIds.includes(id)) return prev;
      return {
        ...prev,
        excludedVideoIds: [...prev.excludedVideoIds, id],
      };
    });
  }, []);

  const unexcludeVideoId = useCallback((id: string) => {
    setSettings((prev) => ({
      ...prev,
      excludedVideoIds: prev.excludedVideoIds.filter((item) => item !== id),
    }));
  }, []);

  const removeVideoFromAllReferences = useCallback((id: string) => {
    setSettings((prev) => ({
      ...prev,
      includedVideoIds: prev.includedVideoIds.filter((v) => v !== id),
      excludedVideoIds: prev.excludedVideoIds.filter((v) => v !== id),
      lastPlayedVideoId: prev.lastPlayedVideoId === id ? null : prev.lastPlayedVideoId,
      playlists: prev.playlists.map((pl) => ({
        ...pl,
        videoIds: pl.videoIds.filter((v) => v !== id),
        updatedAt: Date.now(),
      })),
    }));
  }, []);

  const createPlaylist = useCallback((name: string, initialVideoIds: string[] = []): Playlist | null => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const now = Date.now();
    const playlist: Playlist = {
      id: `pl_${now}_${Math.random().toString(36).slice(2, 7)}`,
      name: trimmed,
      videoIds: Array.from(new Set(initialVideoIds)),
      createdAt: now,
      updatedAt: now,
    };
    setSettings((prev) => ({
      ...prev,
      playlists: [...prev.playlists, playlist],
    }));
    return playlist;
  }, []);

  const renamePlaylist = useCallback((id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSettings((prev) => ({
      ...prev,
      playlists: prev.playlists.map((pl) =>
        pl.id === id ? { ...pl, name: trimmed, updatedAt: Date.now() } : pl
      ),
    }));
  }, []);

  const deletePlaylist = useCallback((id: string) => {
    setSettings((prev) => ({
      ...prev,
      playlists: prev.playlists.filter((pl) => pl.id !== id),
      activePlaylistId: prev.activePlaylistId === id ? null : prev.activePlaylistId,
    }));
  }, []);

  const addVideoToPlaylist = useCallback((playlistId: string, videoId: string) => {
    setSettings((prev) => ({
      ...prev,
      playlists: prev.playlists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if (pl.videoIds.includes(videoId)) return pl;
        return {
          ...pl,
          videoIds: [...pl.videoIds, videoId],
          updatedAt: Date.now(),
        };
      }),
    }));
  }, []);

  const removeVideoFromPlaylist = useCallback((playlistId: string, videoId: string) => {
    setSettings((prev) => ({
      ...prev,
      playlists: prev.playlists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        return {
          ...pl,
          videoIds: pl.videoIds.filter((v) => v !== videoId),
          updatedAt: Date.now(),
        };
      }),
    }));
  }, []);

  const reorderPlaylistVideos = useCallback((playlistId: string, fromIndex: number, toIndex: number) => {
    setSettings((prev) => ({
      ...prev,
      playlists: prev.playlists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= pl.videoIds.length ||
          toIndex >= pl.videoIds.length ||
          fromIndex === toIndex
        ) {
          return pl;
        }
        const nextIds = [...pl.videoIds];
        const [moved] = nextIds.splice(fromIndex, 1);
        nextIds.splice(toIndex, 0, moved);
        return { ...pl, videoIds: nextIds, updatedAt: Date.now() };
      }),
    }));
  }, []);

  const cycleRepeatMode = useCallback(() => {
    setSettings((prev) => {
      const next: RepeatMode =
        prev.repeatMode === 'off'
          ? 'all'
          : prev.repeatMode === 'all'
          ? 'one'
          : 'off';
      return { ...prev, repeatMode: next };
    });
  }, []);

  const toggleShuffle = useCallback(() => {
    setSettings((prev) => ({ ...prev, shuffleEnabled: !prev.shuffleEnabled }));
  }, []);

  return {
    settings,
    update,
    addIncludedFolder,
    removeIncludedFolder,
    addIncludedVideoIds,
    removeIncludedVideoId,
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
  };
}
