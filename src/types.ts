export type RepeatMode = 'off' | 'all' | 'one';

export type AppView = 'library' | 'player' | 'queue' | 'settings';

export interface VideoRecord {
  id: string;
  title: string;
  fileName: string;
  folderName: string;
  folderPath: string;
  durationSec: number;
  sizeBytes: number;
  mimeType: string;
  thumbnailDataUrl: string | null;
  source: 'folder' | 'file';
  addedAt: number;
}

export interface VideoItem extends VideoRecord {
  objectUrl?: string;
}

export interface FolderEntry {
  id: string;
  name: string;
  path: string;
  addedAt: number;
  fileCount: number;
}

export interface AppSettings {
  onboardingCompleted: boolean;
  externalCutoffEnabled: boolean;
  autoSearchEnabled: boolean;
  lockScreenMiniEnabled: boolean;
  includedFolders: FolderEntry[];
  includedVideoIds: string[];
  excludedFolders: string[];
  excludedVideoIds: string[];
  lastPlayedVideoId: string | null;
  repeatMode: RepeatMode;
  audioOnlyMode: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  onboardingCompleted: false,
  externalCutoffEnabled: true,
  autoSearchEnabled: true,
  lockScreenMiniEnabled: true,
  includedFolders: [],
  includedVideoIds: [],
  excludedFolders: [],
  excludedVideoIds: [],
  lastPlayedVideoId: null,
  repeatMode: 'off',
  audioOnlyMode: false,
};
