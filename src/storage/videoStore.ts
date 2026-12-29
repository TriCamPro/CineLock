import type { VideoRecord } from '../types';
import {
  folderNameFromPath,
  isVideoFile,
  normalizeFolderPath,
  stripExtension,
} from '../utils/format';

const DB_NAME = 'cinelock_offline_db';
const DB_VERSION = 1;
const STORE_VIDEOS = 'videos';
const STORE_BLOBS = 'video_blobs';
const STORE_HANDLES = 'dir_handles';

interface StoredHandleEntry {
  id: string;
  name: string;
  path: string;
  handle: FileSystemDirectoryHandle;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      if (typeof indexedDB === 'undefined' || !indexedDB) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_VIDEOS)) {
          db.createObjectStore(STORE_VIDEOS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_BLOBS)) {
          db.createObjectStore(STORE_BLOBS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_HANDLES)) {
          db.createObjectStore(STORE_HANDLES, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    } catch (err) {
      reject(err);
    }
  });
}

export function extractVideoMetadata(
  file: File
): Promise<{ durationSec: number; thumbnailDataUrl: string | null }> {
  return new Promise((resolve) => {
    const tempUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';

    let settled = false;
    const finish = (durationSec: number, thumbnailDataUrl: string | null) => {
      if (settled) return;
      settled = true;
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(tempUrl);
      resolve({ durationSec, thumbnailDataUrl });
    };

    const timer = window.setTimeout(() => {
      finish(Number.isFinite(video.duration) ? video.duration : 0, null);
    }, 3500);

    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) ? video.duration : 0;
      const seekTarget = dur > 2 ? Math.min(dur * 0.15, 5) : 0;
      try {
        video.currentTime = seekTarget;
      } catch {
        window.clearTimeout(timer);
        finish(dur, null);
      }
    };

    video.onseeked = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(video.duration) ? video.duration : 0;
      try {
        const vw = video.videoWidth || 320;
        const vh = video.videoHeight || 180;
        const maxW = 480;
        const scale = Math.min(1, maxW / vw);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(vw * scale));
        canvas.height = Math.max(1, Math.round(vh * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
          finish(dur, dataUrl);
          return;
        }
      } catch {
        // Fallback when codec cannot be drawn to canvas
      }
      finish(dur, null);
    };

    video.onerror = () => {
      window.clearTimeout(timer);
      finish(0, null);
    };

    video.src = tempUrl;
  });
}

export async function getAllVideoRecords(): Promise<VideoRecord[]> {
  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_VIDEOS, 'readonly');
      const store = tx.objectStore(STORE_VIDEOS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as VideoRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getVideoBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readonly');
      const store = tx.objectStore(STORE_BLOBS);
      const req = store.get(id);
      req.onsuccess = () => {
        const row = req.result as { id: string; blob: Blob } | undefined;
        resolve(row?.blob ?? null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveVideoRecordAndBlob(
  record: VideoRecord,
  blob: Blob
): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_VIDEOS, STORE_BLOBS], 'readwrite');
    tx.objectStore(STORE_VIDEOS).put(record);
    tx.objectStore(STORE_BLOBS).put({ id: record.id, blob });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteVideoById(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_VIDEOS, STORE_BLOBS], 'readwrite');
      tx.objectStore(STORE_VIDEOS).delete(id);
      tx.objectStore(STORE_BLOBS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore when storage is restricted in WebView
  }
}

export async function renameVideoRecord(id: string, newTitle: string): Promise<void> {
  const trimmed = newTitle.trim();
  if (!trimmed) return;
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_VIDEOS, 'readwrite');
      const store = tx.objectStore(STORE_VIDEOS);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const record = getReq.result as VideoRecord | undefined;
        if (record) {
          store.put({ ...record, title: trimmed });
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore when storage is restricted in WebView
  }
}

export async function saveDirectoryHandle(
  entry: StoredHandleEntry
): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_HANDLES, 'readwrite');
      tx.objectStore(STORE_HANDLES).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Handle storage not supported in all browsers
  }
}

export async function getAllDirectoryHandles(): Promise<StoredHandleEntry[]> {
  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_HANDLES, 'readonly');
      const req = tx.objectStore(STORE_HANDLES).getAll();
      req.onsuccess = () => resolve((req.result as StoredHandleEntry[]) ?? []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function deleteDirectoryHandle(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_HANDLES, 'readwrite');
      tx.objectStore(STORE_HANDLES).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}

export function buildVideoId(folderPath: string, fileName: string, sizeBytes: number): string {
  const cleanFolder = normalizeFolderPath(folderPath).toLowerCase() || 'root';
  return `${cleanFolder}::${fileName.toLowerCase()}::${sizeBytes}`;
}

export async function ingestFiles(
  files: Array<{ file: File; folderPath: string; source: 'folder' | 'file' }>,
  onProgress?: (done: number, total: number) => void
): Promise<VideoRecord[]> {
  const videoFiles = files.filter((entry) => isVideoFile(entry.file));
  const saved: VideoRecord[] = [];
  let done = 0;

  for (const entry of videoFiles) {
    const { file, folderPath, source } = entry;
    const cleanPath = normalizeFolderPath(folderPath) || (source === 'file' ? 'Added Videos' : 'Videos');
    const id = buildVideoId(cleanPath, file.name, file.size);
    const meta = await extractVideoMetadata(file);
    const record: VideoRecord = {
      id,
      title: stripExtension(file.name),
      fileName: file.name,
      folderName: folderNameFromPath(cleanPath),
      folderPath: cleanPath,
      durationSec: meta.durationSec,
      sizeBytes: file.size,
      mimeType: file.type || 'video/mp4',
      thumbnailDataUrl: meta.thumbnailDataUrl,
      source,
      addedAt: Date.now(),
    };
    await saveVideoRecordAndBlob(record, file);
    saved.push(record);
    done += 1;
    onProgress?.(done, videoFiles.length);
  }

  return saved;
}

export async function collectFilesFromDirectoryHandle(
  handle: FileSystemDirectoryHandle,
  basePath: string
): Promise<Array<{ file: File; folderPath: string; source: 'folder' }>> {
  const results: Array<{ file: File; folderPath: string; source: 'folder' }> = [];

  async function walk(dir: FileSystemDirectoryHandle, currentPath: string) {
    const iterable = dir as unknown as AsyncIterable<[string, FileSystemHandle]>;
    for await (const [, entry] of iterable) {
      if (entry.kind === 'directory') {
        const subDir = entry as FileSystemDirectoryHandle;
        await walk(subDir, `${currentPath}/${subDir.name}`);
      } else if (entry.kind === 'file') {
        const fileHandle = entry as FileSystemFileHandle;
        const file = await fileHandle.getFile();
        if (isVideoFile(file)) {
          results.push({
            file,
            folderPath: currentPath,
            source: 'folder',
          });
        }
      }
    }
  }

  await walk(handle, normalizeFolderPath(basePath) || handle.name);
  return results;
}
