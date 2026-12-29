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
  onPreviousTrack: () => void;
  onNextTrack: () => void;
  onSeek: (timeSec: number) => void;
  onExplicitPause: () => void;
  onExplicitPlay: () => void;
}

let cachedFallbackArtwork: MediaImage[] | null = null;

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

    // Subtle electric-cyan bezel ring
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
 * Android suppresses the system media notification if artwork URLs are missing,
 * empty, or unresolvable (e.g. relative paths in WebView/APK). Always return
 * valid data URIs or absolute URLs.
 */
function getFallbackArtwork(): MediaImage[] {
  if (cachedFallbackArtwork && cachedFallbackArtwork.length > 0) {
    return cachedFallbackArtwork;
  }

  const results: MediaImage[] = [];
  if (typeof document !== 'undefined') {
    const png192 = generateCineLockArtworkPng(192);
    const png512 = generateCineLockArtworkPng(512);
    if (png192) results.push({ src: png192, sizes: '192x192', type: 'image/png' });
    if (png512) results.push({ src: png512, sizes: '512x512', type: 'image/png' });
  }

  if (results.length === 0 && typeof window !== 'undefined') {
    try {
      results.push(
        {
          src: new URL('./pwa-192x192.png', window.location.href).href,
          sizes: '192x192',
          type: 'image/png',
        },
        {
          src: new URL('./pwa-512x512.png', window.location.href).href,
          sizes: '512x512',
          type: 'image/png',
        }
      );
    } catch {
      results.push({ src: './pwa-192x192.png', sizes: '192x192', type: 'image/png' });
    }
  }

  cachedFallbackArtwork = results;
  return results;
}

/**
 * Keeps HTML5 <video> audio active and powers Android notification shade +
 * lock screen media controls:
 * - Never auto-pauses or mutes on visibilitychange, pagehide, or blur.
 * - Acquires Screen Wake Lock while playing (and re-acquires when returning).
 * - Maintains a silent Web Audio API node while playing to keep the audio thread alive.
 * - Always populates valid MediaMetadata artwork (data URI fallback) and live setPositionState.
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
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = state;
    } catch {
      // Ignore restricted WebView mediaSession errors
    }
  }, []);

  const syncPositionState = useCallback(
    (overridePosition?: number) => {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
      const el = videoRef.current;
      if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return;
      const rawPos = overridePosition !== undefined ? overridePosition : el.currentTime;
      const clampedPos = Math.min(Math.max(Number.isFinite(rawPos) ? rawPos : 0, 0), el.duration);
      const rate = Number.isFinite(el.playbackRate) && el.playbackRate > 0 ? el.playbackRate : 1;
      try {
        navigator.mediaSession.setPositionState({
          duration: el.duration,
          playbackRate: rate,
          position: clampedPos,
        });
      } catch {
        // Ignore unsupported setPositionState errors
      }
    },
    [videoRef]
  );

  const syncMediaSession = useCallback(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    if (!activeVideo) {
      try {
        navigator.mediaSession.metadata = null;
      } catch {
        // Ignore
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

    const artwork: MediaImage[] = validThumb
      ? [
          { src: validThumb, sizes: '480x270', type: 'image/jpeg' },
          ...getFallbackArtwork(),
        ]
      : getFallbackArtwork();

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: activeVideo.title || 'CineLock Video',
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
      setPlaybackState('playing');
      syncPositionState();
    });
    safeSet('pause', () => {
      onExplicitPause();
      setPlaybackState('paused');
      syncPositionState();
    });
    safeSet('stop', () => {
      onExplicitPause();
      setPlaybackState('paused');
      syncPositionState();
    });
    safeSet('previoustrack', () => {
      onPreviousTrack();
    });
    safeSet('nexttrack', () => {
      onNextTrack();
    });
    safeSet('seekto', (details) => {
      if (details.seekTime === undefined) return;
      onSeek(details.seekTime);
      syncPositionState(details.seekTime);
    });
    safeSet('seekbackward', (details) => {
      const offset = details.seekOffset ?? 10;
      const target = Math.max(0, (videoRef.current?.currentTime ?? 0) - offset);
      onSeek(target);
      syncPositionState(target);
    });
    safeSet('seekforward', (details) => {
      const el = videoRef.current;
      const offset = details.seekOffset ?? 10;
      const maxDur = el && Number.isFinite(el.duration) && el.duration > 0 ? el.duration : Infinity;
      const target = Math.min(maxDur, (el?.currentTime ?? 0) + offset);
      onSeek(target);
      syncPositionState(target);
    });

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
