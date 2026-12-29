import { useCallback, useEffect, useRef } from 'react';
import type { VideoRecord } from '../types';

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

interface UseBackgroundPlaybackOptions {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  activeVideo: VideoRecord | null;
  isPlaying: boolean;
  userWantsPlayRef: React.MutableRefObject<boolean>;
  onSkip: (direction: -1 | 1) => void;
  onSeek: (timeSec: number) => void;
  onExplicitPause: () => void;
  onExplicitPlay: () => void;
}

/**
 * Keeps HTML5 <video> audio active on Android browsers and WebView APK wrappers:
 * - Never auto-pauses on visibilitychange, pagehide, or blur.
 * - Acquires Screen Wake Lock while playing (and re-acquires when returning).
 * - Maintains a silent Web Audio API node while playing to keep the audio thread alive.
 * - Continuously reinforces navigator.mediaSession metadata, handlers, and playbackState.
 */
export function useBackgroundPlayback({
  videoRef,
  activeVideo,
  isPlaying,
  userWantsPlayRef,
  onSkip,
  onSeek,
  onExplicitPause,
  onExplicitPlay,
}: UseBackgroundPlaybackOptions) {
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const keepAliveSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const releaseWakeLock = useCallback(async () => {
    const sentinel = wakeLockRef.current;
    wakeLockRef.current = null;
    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release();
      } catch {
        // Already released by the OS
      }
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator) || !navigator.wakeLock) {
      return;
    }
    if (wakeLockRef.current && !wakeLockRef.current.released) return;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      wakeLockRef.current = sentinel;
      sentinel.addEventListener('release', () => {
        if (wakeLockRef.current === sentinel) {
          wakeLockRef.current = null;
        }
      });
    } catch {
      // Ignored when denied by battery saver or hidden document
    }
  }, []);

  const startSilentKeepAlive = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      const win = window as WindowWithWebkitAudio;
      const AudioCtor = window.AudioContext || win.webkitAudioContext;
      if (!AudioCtor) return;

      let ctx = audioCtxRef.current;
      if (!ctx || ctx.state === 'closed') {
        ctx = new AudioCtor();
        audioCtxRef.current = ctx;
      }

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      if (!keepAliveSourceRef.current) {
        // 1-second silent PCM buffer looped through a zero-gain node
        const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        source.loop = true;
        gain.gain.value = 0.0001;
        source.connect(gain);
        gain.connect(ctx.destination);
        source.start(0);
        keepAliveSourceRef.current = source;
      }
    } catch {
      // AudioContext unavailable or blocked before gesture
    }
  }, []);

  const stopSilentKeepAlive = useCallback(() => {
    if (keepAliveSourceRef.current) {
      try {
        keepAliveSourceRef.current.stop();
        keepAliveSourceRef.current.disconnect();
      } catch {
        // Ignore already stopped source
      }
      keepAliveSourceRef.current = null;
    }
    const ctx = audioCtxRef.current;
    if (ctx && ctx.state === 'running') {
      void ctx.suspend().catch(() => {});
    }
  }, []);

  const syncMediaSession = useCallback(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    if (!activeVideo) {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = 'none';
      return;
    }

    const artwork: MediaImage[] = activeVideo.thumbnailDataUrl
      ? [{ src: activeVideo.thumbnailDataUrl, sizes: '480x270', type: 'image/jpeg' }]
      : [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ];

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: activeVideo.title,
        artist: activeVideo.folderName || 'CineLock',
        album: 'CineLock Offline',
        artwork,
      });
    } catch {
      // Older Android WebView fallback
    }

    const safeSet = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Unsupported action on this WebView version
      }
    };

    safeSet('play', () => {
      onExplicitPlay();
    });
    safeSet('pause', () => {
      onExplicitPause();
    });
    safeSet('stop', () => {
      onExplicitPause();
    });
    safeSet('previoustrack', () => onSkip(-1));
    safeSet('nexttrack', () => onSkip(1));
    safeSet('seekto', (details) => {
      if (details.seekTime !== undefined) {
        onSeek(details.seekTime);
      }
    });
    safeSet('seekbackward', (details) => {
      const offset = details.seekOffset ?? 10;
      onSeek((videoRef.current?.currentTime ?? 0) - offset);
    });
    safeSet('seekforward', (details) => {
      const offset = details.seekOffset ?? 10;
      onSeek((videoRef.current?.currentTime ?? 0) + offset);
    });

    const el = videoRef.current;
    if (el && Number.isFinite(el.duration) && el.duration > 0) {
      try {
        navigator.mediaSession.setPositionState({
          duration: el.duration,
          playbackRate: el.playbackRate || 1,
          position: Math.min(Math.max(el.currentTime, 0), el.duration),
        });
      } catch {
        // Ignore position state errors
      }
    }

    navigator.mediaSession.playbackState =
      isPlaying || userWantsPlayRef.current ? 'playing' : 'paused';
  }, [activeVideo, isPlaying, userWantsPlayRef, onExplicitPlay, onExplicitPause, onSkip, onSeek, videoRef]);

  // Keep Media Session metadata & action handlers synced on track or play state changes
  useEffect(() => {
    syncMediaSession();
  }, [syncMediaSession]);

  // Manage Wake Lock and silent Web Audio keep-alive while actively playing
  useEffect(() => {
    if (isPlaying) {
      void acquireWakeLock();
      startSilentKeepAlive();
    } else if (!userWantsPlayRef.current) {
      void releaseWakeLock();
      stopSilentKeepAlive();
    }
  }, [isPlaying, userWantsPlayRef, acquireWakeLock, releaseWakeLock, startSilentKeepAlive, stopSilentKeepAlive]);

  // Background resume guard: NEVER pause on visibilitychange/pagehide/blur.
  // If Android WebView pauses the <video> automatically while hidden, try to resume.
  useEffect(() => {
    const attemptResumeIfWanted = () => {
      const el = videoRef.current;
      if (!el || !userWantsPlayRef.current) return;
      if (el.paused && !el.ended) {
        void el.play().catch(() => {
          // Will retry if WebView grants focus back
        });
      }
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'playing';
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (userWantsPlayRef.current) {
          startSilentKeepAlive();
          // Give Android WebView a tick in case it auto-paused the video track on hide
          window.setTimeout(attemptResumeIfWanted, 120);
        }
      } else {
        if (userWantsPlayRef.current) {
          void acquireWakeLock();
          attemptResumeIfWanted();
        }
      }
    };

    const handlePageHide = () => {
      if (userWantsPlayRef.current) {
        startSilentKeepAlive();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [videoRef, userWantsPlayRef, acquireWakeLock, startSilentKeepAlive]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      void releaseWakeLock();
      stopSilentKeepAlive();
    };
  }, [releaseWakeLock, stopSilentKeepAlive]);

  return {
    syncMediaSession,
    startSilentKeepAlive,
    acquireWakeLock,
    releaseWakeLock,
  };
}
