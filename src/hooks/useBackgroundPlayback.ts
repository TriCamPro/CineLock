import { useCallback, useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  MediaSession as NativeMediaSession,
  type MediaSessionAction as NativeMediaSessionAction,
} from '@capgo/capacitor-media-session';
import type { VideoRecord } from '../types';

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

interface UseBackgroundPlaybackOptions {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  activeVideo: VideoRecord | null;
  isPlaying: boolean;
  userWantsPlayRef: React.MutableRefObject<boolean>;
  onPreviousTrack: () => void;
  onNextTrack: () => void;
  onSeek: (timeSec: number) => void;
  onExplicitPause: () => void;
  onExplicitPlay: () => void;
}

let cachedFallbackArtwork: MediaImage[] | null = null;

function isNativeCapacitor(): boolean {
  try {
    return typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function generateCineLockArtworkPng(size: number): string | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const s = size / 512;
    ctx.save();
    ctx.scale(s, s);

    // Pure #000000 AMOLED background
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 512, 512);

    const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    // Subtle electric-cyan bezel ring
    drawRoundRect(24, 24, 464, 464, 96);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.24)';
    ctx.lineWidth = 6;
    ctx.stroke();

    // White padlock shackle
    ctx.beginPath();
    ctx.moveTo(188, 228);
    ctx.lineTo(188, 168);
    ctx.arc(256, 168, 68, Math.PI, 0, false);
    ctx.lineTo(324, 228);
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Electric-cyan lock body
    drawRoundRect(134, 218, 244, 194, 40);
    ctx.fillStyle = '#22D3EE';
    ctx.fill();

    // Play triangle cutout
    ctx.beginPath();
    ctx.moveTo(222, 262);
    ctx.lineTo(320, 315);
    ctx.lineTo(222, 368);
    ctx.closePath();
    ctx.fillStyle = '#000000';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 16;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.fill();

    ctx.restore();
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

/**
 * Generates cached base64 PNG data-URI artwork so Android's MediaStyle
 * notification always renders cleanly offline and inside Capacitor WebViews.
 */
function getFallbackArtwork(): MediaImage[] {
  if (cachedFallbackArtwork && cachedFallbackArtwork.length > 0) {
    return cachedFallbackArtwork;
  }

  const results: MediaImage[] = [];
  if (typeof document !== 'undefined') {
    const png512 = generateCineLockArtworkPng(512);
    const png192 = generateCineLockArtworkPng(192);
    // MediaSessionPlugin.java picks the first artwork entry and breaks, so put highest-res first
    if (png512) results.push({ src: png512, sizes: '512x512', type: 'image/png' });
    if (png192) results.push({ src: png192, sizes: '192x192', type: 'image/png' });
  }

  if (results.length === 0 && typeof window !== 'undefined') {
    try {
      results.push({
        src: new URL('./pwa-512x512.png', window.location.href).href,
        sizes: '512x512',
        type: 'image/png',
      });
    } catch {
      results.push({ src: './pwa-512x512.png', sizes: '512x512', type: 'image/png' });
    }
  }

  cachedFallbackArtwork = results;
  return results;
}

/**
 * Bridges HTML5 <video> playback to:
 * 1) Standard Web `navigator.mediaSession` (Chrome/PWA/Desktop/Web Preview).
 * 2) Native Android `MediaSession` via `@capgo/capacitor-media-session`
 *    when running inside a Capacitor APK (foreground MediaStyle notification + lock screen).
 *
 * Note: `@capawesome-team/capacitor-media-session` is not published on npm;
 * `@capgo/capacitor-media-session` provides the matching native Capacitor 9 API.
 */
export function useBackgroundPlayback({
  videoRef,
  activeVideo,
  isPlaying,
  userWantsPlayRef,
  onPreviousTrack,
  onNextTrack,
  onSeek,
  onExplicitPause,
  onExplicitPlay,
}: UseBackgroundPlaybackOptions) {
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const keepAliveSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const lastNativePosSentRef = useRef<{ sec: number; at: number }>({ sec: -1, at: 0 });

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

  const setPlaybackState = useCallback((state: MediaSessionPlaybackState) => {
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = state;
      } catch {
        // Ignore restricted WebView mediaSession errors
      }
    }

    if (isNativeCapacitor()) {
      try {
        void NativeMediaSession.setPlaybackState({ playbackState: state }).catch(() => {});
      } catch {
        // Ignore native bridge failures
      }
    }
  }, []);

  const syncPositionState = useCallback(
    (overridePosition?: number) => {
      const el = videoRef.current;
      if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return;

      const rawPos = overridePosition !== undefined ? overridePosition : el.currentTime;
      const clampedPos = Math.min(Math.max(Number.isFinite(rawPos) ? rawPos : 0, 0), el.duration);
      const rate = Number.isFinite(el.playbackRate) && el.playbackRate > 0 ? el.playbackRate : 1;

      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        try {
          navigator.mediaSession.setPositionState({
            duration: el.duration,
            playbackRate: rate,
            position: clampedPos,
          });
        } catch {
          // Ignore unsupported setPositionState errors
        }
      }

      if (isNativeCapacitor()) {
        const now = Date.now();
        const isJump =
          overridePosition !== undefined ||
          Math.abs(clampedPos - lastNativePosSentRef.current.sec) >= 2;
        if (isJump || now - lastNativePosSentRef.current.at >= 900) {
          lastNativePosSentRef.current = { sec: clampedPos, at: now };
          try {
            void NativeMediaSession.setPositionState({
              duration: el.duration,
              playbackRate: rate,
              position: clampedPos,
            }).catch(() => {});
          } catch {
            // Ignore native bridge failures
          }
        }
      }
    },
    [videoRef]
  );

  const syncMediaSession = useCallback(() => {
    const hasWebMediaSession = typeof navigator !== 'undefined' && 'mediaSession' in navigator;
    const isNative = isNativeCapacitor();

    if (!activeVideo) {
      if (hasWebMediaSession) {
        try {
          navigator.mediaSession.metadata = null;
        } catch {
          // Ignore
        }
      }
      if (isNative) {
        try {
          void NativeMediaSession.setMetadata({
            title: '',
            artist: '',
            album: '',
            artwork: [],
          }).catch(() => {});
        } catch {
          // Ignore
        }
      }
      setPlaybackState('none');
      return;
    }

    const validThumb =
      activeVideo.thumbnailDataUrl &&
      (activeVideo.thumbnailDataUrl.startsWith('data:image/') ||
        activeVideo.thumbnailDataUrl.startsWith('http://') ||
        activeVideo.thumbnailDataUrl.startsWith('https://'))
        ? activeVideo.thumbnailDataUrl
        : null;

    // Pass video thumbnail alone when valid (Capacitor's Android plugin keeps the last artwork entry)
    const artwork: MediaImage[] = validThumb
      ? [{ src: validThumb, sizes: '480x270', type: 'image/jpeg' }]
      : getFallbackArtwork();

    const metadata = {
      title: activeVideo.title || 'CineLock Video',
      artist: activeVideo.folderName || 'CineLock',
      album: 'CineLock Offline',
      artwork,
    };

    if (hasWebMediaSession) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata(metadata);
      } catch {
        // Older Android WebView fallback
      }
    }

    if (isNative) {
      try {
        void NativeMediaSession.setMetadata(metadata).catch(() => {});
      } catch {
        // Ignore native bridge failures
      }
    }

    const handlePlay = () => {
      onExplicitPlay();
      setPlaybackState('playing');
      syncPositionState();
    };
    const handlePause = () => {
      onExplicitPause();
      setPlaybackState('paused');
      syncPositionState();
    };
    const handleStop = () => {
      onExplicitPause();
      setPlaybackState('paused');
      syncPositionState();
    };
    const handlePrev = () => {
      onPreviousTrack();
    };
    const handleNext = () => {
      onNextTrack();
    };
    const handleSeekTo = (seekTime?: number | null) => {
      if (seekTime == null || !Number.isFinite(seekTime)) return;
      onSeek(seekTime);
      syncPositionState(seekTime);
    };
    const handleSeekBackward = (seekOffset?: number) => {
      const offset = seekOffset ?? 10;
      const target = Math.max(0, (videoRef.current?.currentTime ?? 0) - offset);
      onSeek(target);
      syncPositionState(target);
    };
    const handleSeekForward = (seekOffset?: number) => {
      const el = videoRef.current;
      const offset = seekOffset ?? 10;
      const maxDur = el && Number.isFinite(el.duration) && el.duration > 0 ? el.duration : Infinity;
      const target = Math.min(maxDur, (el?.currentTime ?? 0) + offset);
      onSeek(target);
      syncPositionState(target);
    };

    if (hasWebMediaSession) {
      const safeSetWeb = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
        try {
          navigator.mediaSession.setActionHandler(action, handler);
        } catch {
          // Unsupported action on this WebView version
        }
      };
      safeSetWeb('play', handlePlay);
      safeSetWeb('pause', handlePause);
      safeSetWeb('stop', handleStop);
      safeSetWeb('previoustrack', handlePrev);
      safeSetWeb('nexttrack', handleNext);
      safeSetWeb('seekto', (details) => handleSeekTo(details.seekTime));
      safeSetWeb('seekbackward', (details) => handleSeekBackward(details.seekOffset));
      safeSetWeb('seekforward', (details) => handleSeekForward(details.seekOffset));
    }

    if (isNative) {
      const safeSetNative = (
        action: NativeMediaSessionAction,
        handler: (details: { action: NativeMediaSessionAction; seekTime?: number | null }) => void
      ) => {
        try {
          void NativeMediaSession.setActionHandler({ action }, handler).catch(() => {});
        } catch {
          // Ignore native handler registration failure
        }
      };
      safeSetNative('play', handlePlay);
      safeSetNative('pause', handlePause);
      safeSetNative('stop', handleStop);
      safeSetNative('previoustrack', handlePrev);
      safeSetNative('nexttrack', handleNext);
      safeSetNative('seekto', (details) => handleSeekTo(details.seekTime));
      safeSetNative('seekbackward', () => handleSeekBackward(10));
      safeSetNative('seekforward', () => handleSeekForward(10));
    }

    syncPositionState();
    setPlaybackState(isPlaying || userWantsPlayRef.current ? 'playing' : 'paused');
  }, [
    activeVideo,
    isPlaying,
    userWantsPlayRef,
    onExplicitPlay,
    onExplicitPause,
    onPreviousTrack,
    onNextTrack,
    onSeek,
    videoRef,
    setPlaybackState,
    syncPositionState,
  ]);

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

  // Background resume guard: NEVER pause or mute on visibilitychange/pagehide/blur.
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
      setPlaybackState('playing');
      syncPositionState();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (userWantsPlayRef.current) {
          startSilentKeepAlive();
          setPlaybackState('playing');
          syncPositionState();
          window.setTimeout(attemptResumeIfWanted, 120);
        }
      } else if (userWantsPlayRef.current) {
        void acquireWakeLock();
        attemptResumeIfWanted();
      }
    };

    const handlePageHide = () => {
      if (userWantsPlayRef.current) {
        startSilentKeepAlive();
        setPlaybackState('playing');
        syncPositionState();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [videoRef, userWantsPlayRef, acquireWakeLock, startSilentKeepAlive, setPlaybackState, syncPositionState]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      void releaseWakeLock();
      stopSilentKeepAlive();
    };
  }, [releaseWakeLock, stopSilentKeepAlive]);

  return {
    syncMediaSession,
    syncPositionState,
    setPlaybackState,
    startSilentKeepAlive,
    acquireWakeLock,
    releaseWakeLock,
  };
}
