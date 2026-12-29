export const SUPPORTED_VIDEO_EXTENSIONS = new Set([
  'mp4',
  'm4v',
  'webm',
  'mov',
  'mkv',
  'avi',
  '3gp',
  'ogv',
]);

export function isVideoFile(file: File): boolean {
  if (file.type && file.type.startsWith('video/')) {
    return true;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return SUPPORTED_VIDEO_EXTENSIONS.has(ext);
}

export function stripExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot <= 0) return fileName;
  return fileName.slice(0, lastDot);
}

export function normalizeFolderPath(rawPath: string): string {
  return rawPath
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .trim();
}

export function folderNameFromPath(path: string): string {
  const clean = normalizeFolderPath(path);
  if (!clean) return 'Videos';
  const parts = clean.split('/');
  return parts[parts.length - 1] || 'Videos';
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val < 10 && idx > 0 ? val.toFixed(1) : Math.round(val)} ${units[idx]}`;
}

export function isFolderExcluded(folderPath: string, excludedFolders: string[]): boolean {
  const target = normalizeFolderPath(folderPath).toLowerCase();
  if (!target) return false;
  return excludedFolders.some((raw) => {
    const ex = normalizeFolderPath(raw).toLowerCase();
    if (!ex) return false;
    return target === ex || target.startsWith(`${ex}/`) || target.split('/').includes(ex);
  });
}
