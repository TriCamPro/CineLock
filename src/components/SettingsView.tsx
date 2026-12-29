import {
  FolderX,
  FolderPlus,
  RotateCcw,
  ScanSearch,
  Smartphone,
  Trash2,
  WifiOff,
  EyeOff,
} from 'lucide-react';
import type { AppSettings, VideoRecord } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: AppSettings;
  allVideos: VideoRecord[];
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
      <div className="flex items-start gap-3.5 min-w-0">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#151821] text-[#22D3EE]">
          {icon}
        </div>
        <div className="min-w-0">
          <label htmlFor={id} className="block cursor-pointer text-sm font-semibold text-[#F2F4F8]">
            {title}
          </label>
          <p className="mt-0.5 text-xs leading-relaxed text-[#94A0B4]">{description}</p>
        </div>
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-1 inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] ${
          checked
            ? 'border-[#22D3EE] bg-[#22D3EE]'
            : 'border-[#333A4C] bg-[#151821]'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full transition-transform ${
            checked ? 'translate-x-6 bg-black' : 'translate-x-1 bg-[#94A0B4]'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsView({
  settings,
  allVideos,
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
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F2F4F8]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#94A0B4]">
          Control offline privacy, automatic file scanning, and lock screen playback.
        </p>
      </div>

      {/* Privacy & External Isolation */}
      <section aria-labelledby="settings-privacy-heading">
        <h2
          id="settings-privacy-heading"
          className="mb-2 text-sm font-medium text-[#22D3EE]"
        >
          Privacy and connections
        </h2>
        <div className="divide-y divide-[#222734] rounded-2xl border border-[#222734] bg-[#0D0F14] px-5">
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
          className="mb-2 text-sm font-medium text-[#22D3EE]"
        >
          Library scanning
        </h2>
        <div className="rounded-2xl border border-[#222734] bg-[#0D0F14] px-5">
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
          className="text-sm font-medium text-[#22D3EE]"
        >
          Folder and video rules
        </h2>

        {settings.includedFolders.length === 0 &&
        settings.excludedFolders.length === 0 &&
        excludedVideos.length === 0 ? (
          <div className="rounded-2xl border border-[#222734] bg-[#0D0F14] px-5 py-6 text-sm text-[#94A0B4]">
            No folder or exclusion rules configured yet. Use the + button in Library to add or exclude folders and videos.
          </div>
        ) : (
          <div className="space-y-4">
            {settings.includedFolders.length > 0 && (
              <div className="rounded-2xl border border-[#222734] bg-[#0D0F14] p-4">
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-[#94A0B4]">
                  <FolderPlus className="h-3.5 w-3.5 text-[#22D3EE]" />
                  <span>Included folders</span>
                </div>
                <div className="divide-y divide-[#222734]">
                  {settings.includedFolders.map((folder) => (
                    <div
                      key={folder.id}
                      className="flex min-h-[48px] items-center justify-between gap-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm text-[#F2F4F8]">{folder.path}</div>
                        <div className="text-xs text-[#94A0B4] tabular-nums">
                          {folder.fileCount} video{folder.fileCount === 1 ? '' : 's'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveIncludedFolder(folder.id)}
                        aria-label={`Remove included folder ${folder.path}`}
                        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#94A0B4] hover:bg-[#151821] hover:text-[#F87171]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {settings.excludedFolders.length > 0 && (
              <div className="rounded-2xl border border-[#222734] bg-[#0D0F14] p-4">
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-[#94A0B4]">
                  <FolderX className="h-3.5 w-3.5 text-[#F87171]" />
                  <span>Excluded folders</span>
                </div>
                <div className="divide-y divide-[#222734]">
                  {settings.excludedFolders.map((path) => (
                    <div
                      key={path}
                      className="flex min-h-[48px] items-center justify-between gap-3 py-2"
                    >
                      <span className="truncate text-sm text-[#F2F4F8]">{path}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveExcludedFolder(path)}
                        aria-label={`Remove excluded folder ${path}`}
                        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#94A0B4] hover:bg-[#151821] hover:text-[#22D3EE]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {excludedVideos.length > 0 && (
              <div className="rounded-2xl border border-[#222734] bg-[#0D0F14] p-4">
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-[#94A0B4]">
                  <EyeOff className="h-3.5 w-3.5 text-[#F87171]" />
                  <span>Excluded videos</span>
                </div>
                <div className="divide-y divide-[#222734]">
                  {excludedVideos.map((video) => (
                    <div
                      key={video.id}
                      className="flex min-h-[48px] items-center justify-between gap-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm text-[#F2F4F8]">{video.title}</div>
                        <div className="text-xs text-[#94A0B4]">{video.folderName}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUnexcludeVideo(video.id)}
                        className="min-h-[40px] shrink-0 rounded-lg px-3 text-xs font-medium text-[#22D3EE] hover:bg-[#151821]"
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
        <h2 id="settings-app-heading" className="text-sm font-medium text-[#22D3EE]">
          App
        </h2>

        <PWAInstallButton variant="row" />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onRerunOnboarding}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#222734] bg-[#0D0F14] px-4 text-sm font-medium text-[#F2F4F8] hover:border-[#22D3EE]/50"
          >
            <RotateCcw className="h-4 w-4 text-[#22D3EE]" />
            Run startup setup
          </button>

          <button
            type="button"
            onClick={onClearLibrary}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#222734] bg-[#0D0F14] px-4 text-sm font-medium text-[#F87171] hover:border-[#F87171]/50"
          >
            <Trash2 className="h-4 w-4" />
            Clear saved library
          </button>
        </div>

        <p className="pt-2 text-xs leading-relaxed text-[#94A0B4]">
          On Samsung Galaxy A30, install CineLock to your home screen via Chrome for offline use. Locking your screen keeps audio running with native Android media notification controls.
        </p>
      </section>
    </div>
  );
}
