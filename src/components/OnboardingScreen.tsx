import { useState } from 'react';
import { ArrowRight, Check, FolderPlus, FolderX, ShieldCheck } from 'lucide-react';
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
    <div className="flex min-h-screen w-full items-center justify-center bg-[#F4F6FA] px-5 py-10 transition-colors duration-200 dark:bg-black">
      <div className="w-full max-w-2xl">
        <div className="flex items-center gap-3">
          <BrandMark size={40} />
          <span className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#F2F4F8]">
            CineLock
          </span>
        </div>

        <h1 className="mt-8 max-w-xl font-display text-[clamp(2rem,4vw,2.75rem)] font-semibold leading-[1.12] tracking-tight text-slate-900 [text-wrap:balance] dark:text-[#F2F4F8]">
          Music videos that keep playing when your screen locks.
        </h1>
        <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-slate-600 dark:text-[#94A0B4]">
          Built for AMOLED battery life and complete offline privacy. Your video files never leave this device.
        </p>

        {step === 'permission' ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#222734] dark:bg-[#0D0F14] sm:p-8">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0891B2] dark:bg-[#151821] dark:text-[#22D3EE]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F2F4F8]">
                  Allow local file access
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A0B4]">
                  CineLock needs permission to read your local MP4 and music video files. No internet connection, account, or microphone access is ever required.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleGrant}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0891B2] px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] dark:bg-[#22D3EE] dark:text-black"
              >
                Allow Files Permission
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onComplete}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-200 bg-transparent px-5 py-3 text-sm font-medium text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#22D3EE] dark:border-[#222734] dark:text-[#94A0B4] dark:hover:border-[#3A4256] dark:hover:text-[#F2F4F8]"
              >
                Skip setup
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#222734] dark:bg-[#0D0F14] sm:p-8">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F2F4F8]">
              Choose folders to include or exclude
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A0B4]">
              Pick the folders that hold your music videos, block folders you want hidden, or skip right into your library.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={onIncludeFolder}
                disabled={isImporting}
                className="flex min-h-[56px] items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left transition-colors hover:border-[#0891B2]/60 focus-visible:outline-2 focus-visible:outline-[#22D3EE] disabled:opacity-50 dark:border-[#222734] dark:bg-[#151821] dark:hover:border-[#22D3EE]/60"
              >
                <FolderPlus className="h-5 w-5 shrink-0 text-[#0891B2] dark:text-[#22D3EE]" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-[#F2F4F8]">
                    Include Folder
                  </div>
                  <div className="text-xs text-slate-600 tabular-nums dark:text-[#94A0B4]">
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
                className="flex min-h-[56px] items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left transition-colors hover:border-red-400 focus-visible:outline-2 focus-visible:outline-[#22D3EE] disabled:opacity-50 dark:border-[#222734] dark:bg-[#151821] dark:hover:border-[#F87171]/60"
              >
                <FolderX className="h-5 w-5 shrink-0 text-red-600 dark:text-[#F87171]" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-[#F2F4F8]">
                    Exclude Folder
                  </div>
                  <div className="text-xs text-slate-600 tabular-nums dark:text-[#94A0B4]">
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
                className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0891B2] focus:outline-none dark:border-[#222734] dark:bg-black dark:text-[#F2F4F8] dark:placeholder:text-[#647084] dark:focus:border-[#22D3EE]"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-900 hover:border-red-400 whitespace-nowrap shrink-0 dark:border-[#222734] dark:bg-[#151821] dark:text-[#F2F4F8] dark:hover:border-[#F87171]/50"
              >
                Exclude
              </button>
            </form>

            {isImporting && importProgress && (
              <p className="mt-4 text-xs text-[#0891B2] tabular-nums dark:text-[#22D3EE]">
                Importing local videos ({importProgress.done} of {importProgress.total})…
              </p>
            )}

            {(settings.includedFolders.length > 0 || settings.excludedFolders.length > 0) && (
              <div className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-xs text-slate-600 dark:border-[#222734] dark:text-[#94A0B4]">
                {settings.includedFolders.map((folder) => (
                  <div key={folder.id} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 truncate text-slate-900 dark:text-[#F2F4F8]">
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#0891B2] dark:text-[#22D3EE]" />
                      <span className="truncate">{folder.path}</span>
                    </span>
                    <span className="shrink-0 tabular-nums">{folder.fileCount} videos</span>
                  </div>
                ))}
                {settings.excludedFolders.map((path) => (
                  <div key={path} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 truncate text-red-600 dark:text-[#F87171]">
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
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0891B2] px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] dark:bg-[#22D3EE] dark:text-black"
              >
                {hasConfigured ? 'Continue to Library' : 'Skip for Now'}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setStep('permission')}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap dark:border-[#222734] dark:text-[#94A0B4] dark:hover:text-[#F2F4F8]"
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
