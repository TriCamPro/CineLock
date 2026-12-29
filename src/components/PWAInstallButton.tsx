import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'inline' | 'row';
}

export function PWAInstallButton({ variant = 'inline' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    if (variant === 'row') {
      return (
        <button
          type="button"
          onClick={() => void install()}
          className="flex min-h-[44px] w-full items-center justify-between gap-4 rounded-xl bg-[#151821] px-4 py-3 text-left transition-colors hover:bg-[#1C202C] focus-visible:outline-2 focus-visible:outline-[#22D3EE]"
        >
          <div className="min-w-0">
            <div className="text-sm font-medium text-[#F2F4F8]">Install CineLock App</div>
            <div className="text-xs text-[#94A0B4]">
              Add to your Samsung A30 home screen for offline fullscreen playback
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#22D3EE] px-3.5 py-2 text-xs font-semibold text-black whitespace-nowrap">
            <Download className="h-3.5 w-3.5" />
            Install
          </span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#222734] bg-[#151821] px-4 py-2 text-sm font-medium text-[#F2F4F8] transition-colors hover:border-[#22D3EE]/50 hover:text-[#22D3EE] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#22D3EE]"
      >
        <Download className="h-4 w-4" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#222734] bg-[#151821] px-4 py-2 text-sm font-medium text-[#F2F4F8] transition-colors hover:border-[#22D3EE]/50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#22D3EE]"
        >
          <Download className="h-4 w-4" />
          Add to Home Screen
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Install CineLock on iPhone or iPad"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#222734] bg-[#0D0F14] p-6">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-base font-semibold text-[#F2F4F8]">Install on iOS</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install guide"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#94A0B4] hover:bg-[#151821] hover:text-[#F2F4F8]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#94A0B4]">
                Tap the <span className="font-semibold text-[#F2F4F8]">Share</span> button in Safari, then choose{' '}
                <span className="font-semibold text-[#F2F4F8]">Add to Home Screen</span> to launch CineLock offline.
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-[#22D3EE] px-4 py-2.5 text-sm font-semibold text-black hover:opacity-90"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
