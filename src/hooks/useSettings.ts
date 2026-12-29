import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_SETTINGS, type AppSettings, type FolderEntry, type RepeatMode } from '../types';
import { normalizeFolderPath } from '../utils/format';

const SETTINGS_KEY = 'cinelock_settings_v1';

function readSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      includedFolders: Array.isArray(parsed.includedFolders) ? parsed.includedFolders : [],
      includedVideoIds: Array.isArray(parsed.includedVideoIds) ? parsed.includedVideoIds : [],
      excludedFolders: Array.isArray(parsed.excludedFolders) ? parsed.excludedFolders : [],
      excludedVideoIds: Array.isArray(parsed.excludedVideoIds) ? parsed.excludedVideoIds : [],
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
    cycleRepeatMode,
  };
}
