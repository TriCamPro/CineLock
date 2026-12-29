import { Component, type ErrorInfo, type ReactNode } from 'react';
import { BrandMark } from './BrandMark';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected playback or storage error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('CineLock ErrorBoundary caught error:', error, info);
  }

  handleReload = () => {
    try {
      window.location.reload();
    } catch {
      this.setState({ hasError: false, message: '' });
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-black px-6 py-12 text-center text-[#F2F4F8]">
        <div className="max-w-sm space-y-4">
          <div className="flex justify-center">
            <BrandMark size={48} />
          </div>
          <h1 className="font-display text-xl font-semibold text-[#F2F4F8]">
            CineLock ran into an issue
          </h1>
          <p className="text-sm leading-relaxed text-[#94A0B4]">
            Your saved videos and playlists are safe on this device. Reload the app to continue.
          </p>
          {this.state.message && (
            <p className="break-words rounded-xl border border-[#222734] bg-[#0D0F14] px-3 py-2 font-mono text-xs text-[#94A0B4]">
              {this.state.message}
            </p>
          )}
          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#22D3EE] px-6 text-sm font-semibold text-black transition-opacity hover:opacity-90"
          >
            Reload CineLock
          </button>
        </div>
      </div>
    );
  }
}
