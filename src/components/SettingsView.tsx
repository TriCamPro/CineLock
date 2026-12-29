import {
  EyeOff,
  FolderPlus,
  FolderX,
  Monitor,
  Moon,
  RotateCcw,
  ScanSearch,
  Smartphone,
  Sun,
  Trash2,
  WifiOff,
} from 'lucide-react';
import type { AppSettings, ThemeMode, VideoRecord } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: AppSettings;
  allVideos: VideoRecord[];
  systemPrefersDark: boolean;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onToggleExternalCutoff: (enabled: boolean) => void;
  onToggleAutoSearch: (enabled: boolean) => void;
  onToggleLockScreenMini: (enabled: boolean) => void;
  onRemoveIncludedFolder: (id: string) => void;
  onRemoveExcludedFolder: (path: string) => void;
  onUnexcludeVideo: (id: string) => void;
  onRerunOnboarding: () => void;
  onClearLibrary: () => void;
}

interface SwitchRowProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  id: string;
}

function SwitchRow({ icon, title, description, checked, onChange, id }: SwitchRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <div className="flex min-w-0 items-start gap-3.5">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0891B2] dark:bg-[#151821] dark:text-[#22D3EE]">
          {icon}
        </div>
        <div className="min-w-0">
          <label
            htmlFor={id}
            className="block cursor-pointer text-sm font-semibold text-slate-900 dark:text-[#F2F4F8]"
          >
            {title}
          </label>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-[#94A0B4]">
            {description}
          </p>
        </div>
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-1 inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0891B2] dark:focus-visible:outline-[#22D3EE] ${
          checked
            ? 'border-[#0891B2] bg-[#0891B2] dark:border-[#22D3EE] dark:bg-[#22D3EE]'
            : 'border-slate-300 bg-slate-200 dark:border-[#333A4C] dark:bg-[#151821]'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full transition-transform ${
            checked
              ? 'translate-x-6 bg-white dark:bg-black'
              : 'translate-x-1 bg-slate-500 dark:bg-[#94A0B4]'
          }`}
        />
      </button>
    </div>
  );
}

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
  { value: 'system', label: 'System Default', icon: <Monitor className="h-4 w-4" /> },
  { value: 'dark', label: 'AMOLED Dark', icon: <Moon className="h-4 w-4" /> },
  { value: 'light', label: 'Light', icon: <Sun className="h-4 w-4" /> },
];

export function SettingsView({
  settings,
  allVideos,
  systemPrefersDark,
  onChangeThemeMode,
  onToggleExternalCutoff,
  onToggleAutoSearch,
  onToggleLockScreenMini,
  onRemoveIncludedFolder,
  onRemoveExcludedFolder,
  onUnexcludeVideo,
  onRerunOnboarding,
  onClearLibrary,
}: SettingsViewProps) {
  const excludedVideos = allVideos.filter((v) => settings.excludedVideoIds.includes(v.id));

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 pb-24">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#F2F4F8]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-[#94A0B4]">
          Control appearance, offline privacy, automatic file scanning, and lock screen playback.
        </p>
      </div>

      {/* Appearance & Privacy */}
      <section aria-labelledby="settings-privacy-heading">
        <h2
          id="settings-privacy-heading"
          className="mb-2 text-sm font-medium text-[#0891B2] dark:text-[#22D3EE]"
        >
          Appearance and privacy
        </h2>
        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-5 transition-colors duration-200 dark:divide-[#222734] dark:border-[#222734] dark:bg-[#0D0F14]">
          <div className="py-4">
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0891B2] dark:bg-[#151821] dark:text-[#22D3EE]">
                {settings.themeMode === 'system' ? (
                  <Monitor className="h-4 w-4" />
                ) : settings.themeMode === 'dark' ? (
                  <Moon className="h-4 w-4" />
                ) : (
                  <Sun className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-[#F2F4F8]">
                  Theme
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-[#94A0B4]">
                  {settings.themeMode === 'system'
                    ? `Matches your device setting automatically (currently ${systemPrefersDark ? 'AMOLED dark' : 'light'}).`
                    : settings.themeMode === 'dark'
                    ? 'Uses pure #000000 AMOLED dark surfaces to save battery on Samsung displays.'
                    : 'Uses clean, high-contrast light surfaces.'}
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label="Theme mode"
              className="mt-3.5 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-[#222734] dark:bg-[#151821]"
            >
              {THEME_OPTIONS.map((option) => {
                const active = settings.themeMode === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeThemeMode(option.value)}
                    className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-medium leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0891B2] sm:flex-row sm:gap-1.5 sm:text-xs dark:focus-visible:outline-[#22D3EE] ${
                      active
                        ? 'bg-white text-[#0891B2] shadow-sm dark:bg-black dark:text-[#22D3EE]'
                        : 'text-slate-600 hover:text-slate-900 dark:text-[#94A0B4] dark:hover:text-[#F2F4F8]'
                    }`}
                  >
                    {option.icon}
                    <span className="text-center">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <SwitchRow
            id="switch-external-cutoff"
            icon={<WifiOff className="h-4 w-4" />}
            title="Cut off external connections"
            description="Blocks casting, remote playback, microphone access, and external links so CineLock runs strictly locally on your device."
            checked={settings.externalCutoffEnabled}
            onChange={onToggleExternalCutoff}
          />
          <SwitchRow
            id="switch-lock-mini"
            icon={<Smartphone className="h-4 w-4" />}
            title="Lock screen mini display"
            description="Allow the live mini video display with skimmer and playback buttons on the CineLock lock screen view."
            checked={settings.lockScreenMiniEnabled}
            onChange={onToggleLockScreenMini}
          />
        </div>
      </section>

      {/* Auto-Search ONLY in Settings */}
      <section aria-labelledby="settings-scanning-heading">
        <h2
          id="settings-scanning-heading"
          className="mb-2 text-sm font-medium text-[#0891B2] dark:text-[#22D3EE]"
        >
          Library scanning
        </h2>
        <div className="rounded-2xl border border-slate-200 bg-white px-5 transition-colors duration-200 dark:border-[#222734] dark:bg-[#0D0F14]">
          <SwitchRow
            id="switch-auto-search"
            icon={<ScanSearch className="h-4 w-4" />}
            title="Auto-search for video files"
            description="Automatically re-scan linked video folders for new MP4 and music video files. When turned off, only manually added videos and folders are shown."
            checked={settings.autoSearchEnabled}
            onChange={onToggleAutoSearch}
          />
        </div>
      </section>

      {/* Folder & Video Rules */}
      <section aria-labelledby="settings-rules-heading" className="space-y-4">
        <h2
          id="settings-rules-heading"
          className="text-sm font-medium text-[#0891B2] dark:text-[#22D3EE]"
        >
          Folder and video rules
        </h2>

        {settings.includedFolders.length === 0 &&
        settings.excludedFolders.length === 0 &&
        excludedVideos.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-6 text-sm text-slate-600 transition-colors duration-200 dark:border-[#222734] dark:bg-[#0D0F14] dark:text-[#94A0B4]">
            No folder or exclusion rules configured yet. Use the + button in Library to add or exclude folders and videos.
          </div>
        ) : (
          <div className="space-y-4">
            {settings.includedFolders.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 transition-colors duration-200 dark:border-[#222734] dark:bg-[#0D0F14]">
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-[#94A0B4]">
                  <FolderPlus className="h-3.5 w-3.5 text-[#0891B2] dark:text-[#22D3EE]" />
                  <span>Included folders</span>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-[#222734]">
                  {settings.includedFolders.map((folder) => (
                    <div
                      key={folder.id}
                      className="flex min-h-[48px] items-center justify-between gap-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm text-slate-900 dark:text-[#F2F4F8]">
                          {folder.path}
                        </div>
                        <div className="text-xs text-slate-600 tabular-nums dark:text-[#94A0B4]">
                          {folder.fileCount} video{folder.fileCount === 1 ? '' : 's'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveIncludedFolder(folder.id)}
                        aria-label={`Remove included folder ${folder.path}`}
                        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-red-600 dark:text-[#94A0B4] dark:hover:bg-[#151821] dark:hover:text-[#F87171]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {settings.excludedFolders.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 transition-colors duration-200 dark:border-[#222734] dark:bg-[#0D0F14]">
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-[#94A0B4]">
                  <FolderX className="h-3.5 w-3.5 text-red-600 dark:text-[#F87171]" />
                  <span>Excluded folders</span>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-[#222734]">
                  {settings.excludedFolders.map((path) => (
                    <div
                      key={path}
                      className="flex min-h-[48px] items-center justify-between gap-3 py-2"
                    >
                      <span className="truncate text-sm text-slate-900 dark:text-[#F2F4F8]">
                        {path}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveExcludedFolder(path)}
                        aria-label={`Remove excluded folder ${path}`}
                        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-[#0891B2] dark:text-[#94A0B4] dark:hover:bg-[#151821] dark:hover:text-[#22D3EE]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {excludedVideos.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 transition-colors duration-200 dark:border-[#222734] dark:bg-[#0D0F14]">
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-[#94A0B4]">
                  <EyeOff className="h-3.5 w-3.5 text-red-600 dark:text-[#F87171]" />
                  <span>Excluded videos</span>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-[#222734]">
                  {excludedVideos.map((video) => (
                    <div
                      key={video.id}
                      className="flex min-h-[48px] items-center justify-between gap-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm text-slate-900 dark:text-[#F2F4F8]">
                          {video.title}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-[#94A0B4]">
                          {video.folderName}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUnexcludeVideo(video.id)}
                        className="min-h-[40px] shrink-0 rounded-lg px-3 text-xs font-medium text-[#0891B2] hover:bg-slate-100 dark:text-[#22D3EE] dark:hover:bg-[#151821]"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* App & Maintenance */}
      <section aria-labelledby="settings-app-heading" className="space-y-3">
        <h2
          id="settings-app-heading"
          className="text-sm font-medium text-[#0891B2] dark:text-[#22D3EE]"
        >
          App
        </h2>

        <PWAInstallButton variant="row" />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onRerunOnboarding}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-900 transition-colors hover:border-[#0891B2]/50 dark:border-[#222734] dark:bg-[#0D0F14] dark:text-[#F2F4F8] dark:hover:border-[#22D3EE]/50"
          >
            <RotateCcw className="h-4 w-4 text-[#0891B2] dark:text-[#22D3EE]" />
            Run startup setup
          </button>

          <button
            type="button"
            onClick={onClearLibrary}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-red-600 transition-colors hover:border-red-400 dark:border-[#222734] dark:bg-[#0D0F14] dark:text-[#F87171] dark:hover:border-[#F87171]/50"
          >
            <Trash2 className="h-4 w-4" />
            Clear saved library
          </button>
        </div>

        <p className="pt-2 text-xs leading-relaxed text-slate-600 dark:text-[#94A0B4]">
          On Samsung Galaxy A30, install CineLock to your home screen via Chrome for offline use. Use the Screen Lock button in the player to black out the AMOLED screen while audio continues playing.
        </p>
      </section>
    </div>
  );
}
