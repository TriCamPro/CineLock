export type RepeatMode = 'off' | 'all' | 'one';

export type ThemeMode = 'system' | 'dark' | 'light';

export type AppView = 'library' | 'playlists' | 'player' | 'settings';

export type SleepTimerMode = 'off' | '15' | '30' | '60' | 'end_of_video';

export interface Playlist {
  id: string;
  name: string;
  videoIds: string[];
  createdAt: number;
  updatedAt: number;
}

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
  playlists: Playlist[];
  activePlaylistId: string | null;
  lastPlayedVideoId: string | null;
  repeatMode: RepeatMode;
  shuffleEnabled: boolean;
  audioOnlyMode: boolean;
  themeMode: ThemeMode;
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
  playlists: [],
  activePlaylistId: null,
  lastPlayedVideoId: null,
  repeatMode: 'off',
  shuffleEnabled: false,
  audioOnlyMode: false,
  themeMode: 'system',
};
