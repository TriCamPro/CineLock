import { useState } from 'react';
import { Check, FolderX, FolderPlus, ShieldCheck, ArrowRight } from 'lucide-react';
import type { AppSettings } from '../types';
import { BrandMark } from './BrandMark';

interface OnboardingScreenProps {
  settings: AppSettings;
  isImporting: boolean;
  importProgress: { done: number; total: number } | null;
  onRequestFilesAccess: () => void;
  onIncludeFolder: () => void;
  onExcludeFolder: (path?: string) => void;
  onComplete: () => void;
}

export function OnboardingScreen({
  settings,
  isImporting,
  importProgress,
  onRequestFilesAccess,
  onIncludeFolder,
  onExcludeFolder,
  onComplete,
}: OnboardingScreenProps) {
  const [step, setStep] = useState<'permission' | 'folders'>('permission');
  const [excludeInput, setExcludeInput] = useState('');

  const handleGrant = () => {
    onRequestFilesAccess();
    setStep('folders');
  };

  const handleAddExcludePath = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = excludeInput.trim();
    if (!trimmed) return;
    onExcludeFolder(trimmed);
    setExcludeInput('');
  };

  const hasConfigured =
    settings.includedFolders.length > 0 || settings.excludedFolders.length > 0;

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-black px-5 py-10">
      <div className="w-full max-w-2xl">
        <div className="flex items-center gap-3">
          <BrandMark size={40} />
          <span className="font-display text-2xl font-semibold tracking-tight text-[#F2F4F8]">
            CineLock
          </span>
        </div>

        <h1 className="mt-8 max-w-xl font-display text-[clamp(2rem,4vw,2.75rem)] font-semibold leading-[1.12] tracking-tight text-[#F2F4F8] [text-wrap:balance]">
          Music videos that keep playing when your screen locks.
        </h1>
        <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-[#94A0B4]">
          Built for AMOLED battery life and complete offline privacy. Your video files never leave this device.
        </p>

        {step === 'permission' ? (
          <div className="mt-8 rounded-2xl border border-[#222734] bg-[#0D0F14] p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#151821] text-[#22D3EE]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold text-[#F2F4F8]">
                  Allow local file access
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#94A0B4]">
                  CineLock needs permission to read your local MP4 and music video files. No internet connection, account, or microphone access is ever required.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleGrant}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#22D3EE] px-5 py-3 text-sm font-semibold text-black transition-opacity hover:opacity-90 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
              >
                Allow Files Permission
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onComplete}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#222734] bg-transparent px-5 py-3 text-sm font-medium text-[#94A0B4] transition-colors hover:border-[#3A4256] hover:text-[#F2F4F8] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#22D3EE]"
              >
                Skip setup
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-[#222734] bg-[#0D0F14] p-6 sm:p-8">
            <h2 className="font-display text-lg font-semibold text-[#F2F4F8]">
              Choose folders to include or exclude
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#94A0B4]">
              Pick the folders that hold your music videos, block folders you want hidden, or skip right into your library.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={onIncludeFolder}
                disabled={isImporting}
                className="flex min-h-[56px] items-center gap-3 rounded-xl border border-[#222734] bg-[#151821] px-4 py-3 text-left transition-colors hover:border-[#22D3EE]/60 focus-visible:outline-2 focus-visible:outline-[#22D3EE] disabled:opacity-50"
              >
                <FolderPlus className="h-5 w-5 shrink-0 text-[#22D3EE]" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F2F4F8]">Include Folder</div>
                  <div className="text-xs text-[#94A0B4] tabular-nums">
                    {settings.includedFolders.length > 0
                      ? `${settings.includedFolders.length} added`
                      : 'Add video folder'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onExcludeFolder()}
                disabled={isImporting}
                className="flex min-h-[56px] items-center gap-3 rounded-xl border border-[#222734] bg-[#151821] px-4 py-3 text-left transition-colors hover:border-[#F87171]/60 focus-visible:outline-2 focus-visible:outline-[#22D3EE] disabled:opacity-50"
              >
                <FolderX className="h-5 w-5 shrink-0 text-[#F87171]" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F2F4F8]">Exclude Folder</div>
                  <div className="text-xs text-[#94A0B4] tabular-nums">
                    {settings.excludedFolders.length > 0
                      ? `${settings.excludedFolders.length} excluded`
                      : 'Pick folder to ignore'}
                  </div>
                </div>
              </button>
            </div>

            <form onSubmit={handleAddExcludePath} className="mt-4 flex gap-2">
              <input
                type="text"
                value={excludeInput}
                onChange={(e) => setExcludeInput(e.target.value)}
                placeholder="Or type folder name to exclude (e.g. WhatsApp Video)"
                aria-label="Folder name to exclude"
                className="min-h-[44px] flex-1 rounded-xl border border-[#222734] bg-black px-3.5 text-sm text-[#F2F4F8] placeholder:text-[#647084] focus:border-[#22D3EE] focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl border border-[#222734] bg-[#151821] px-4 text-sm font-medium text-[#F2F4F8] hover:border-[#F87171]/50 whitespace-nowrap shrink-0"
              >
                Exclude
              </button>
            </form>

            {isImporting && importProgress && (
              <p className="mt-4 text-xs text-[#22D3EE] tabular-nums">
                Importing local videos ({importProgress.done} of {importProgress.total})…
              </p>
            )}

            {(settings.includedFolders.length > 0 || settings.excludedFolders.length > 0) && (
              <div className="mt-5 space-y-2 border-t border-[#222734] pt-4 text-xs text-[#94A0B4]">
                {settings.includedFolders.map((folder) => (
                  <div key={folder.id} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 truncate text-[#F2F4F8]">
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#22D3EE]" />
                      <span className="truncate">{folder.path}</span>
                    </span>
                    <span className="shrink-0 tabular-nums">{folder.fileCount} videos</span>
                  </div>
                ))}
                {settings.excludedFolders.map((path) => (
                  <div key={path} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 truncate text-[#F87171]">
                      <FolderX className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{path}</span>
                    </span>
                    <span className="shrink-0">Excluded</span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onComplete}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#22D3EE] px-5 py-3 text-sm font-semibold text-black transition-opacity hover:opacity-90 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
              >
                {hasConfigured ? 'Continue to Library' : 'Skip for Now'}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setStep('permission')}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#222734] px-5 py-3 text-sm font-medium text-[#94A0B4] hover:text-[#F2F4F8] whitespace-nowrap"
              >
                Back
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
