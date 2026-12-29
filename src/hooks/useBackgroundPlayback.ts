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

const ARTWORK_SIZE = 128;
const ARTWORK_JPEG_QUALITY = 0.7;

let cachedFallbackArtwork: string | null = null;
const downscaledThumbCache = new Map<string, string>();
const MAX_THUMB_CACHE = 40;

function isNativeCapacitor(): boolean {
  try {
    return typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Generates a lightweight 128x128 JPEG data URI of the CineLock icon
 * so passing artwork across the Capacitor native bridge uses minimal memory/CPU.
 */
function getFallbackArtworkDataUri(): string | null {
  if (cachedFallbackArtwork) return cachedFallbackArtwork;
  if (typeof document === 'undefined') return null;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = ARTWORK_SIZE;
    canvas.height = ARTWORK_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const s = ARTWORK_SIZE / 512;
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
    cachedFallbackArtwork = canvas.toDataURL('image/jpeg', ARTWORK_JPEG_QUALITY);
    return cachedFallbackArtwork;
  } catch {
    return null;
  }
}

function downscaleTo128Jpeg(src: string, cacheKey: string): Promise<string | null> {
  const existing = downscaledThumbCache.get(cacheKey);
  if (existing) return Promise.resolve(existing);
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  // Skip generating canvas thumbnails while app is hidden to save CPU/RAM
  if (document.hidden) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = ARTWORK_SIZE;
        canvas.height = ARTWORK_SIZE;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, ARTWORK_SIZE, ARTWORK_SIZE);
        // Center-crop cover into 128x128 square
        const iw = img.naturalWidth || ARTWORK_SIZE;
        const ih = img.naturalHeight || ARTWORK_SIZE;
        const scale = Math.max(ARTWORK_SIZE / iw, ARTWORK_SIZE / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        ctx.drawImage(img, (ARTWORK_SIZE - dw) / 2, (ARTWORK_SIZE - dh) / 2, dw, dh);
        const jpeg = canvas.toDataURL('image/jpeg', ARTWORK_JPEG_QUALITY);
        if (downscaledThumbCache.size >= MAX_THUMB_CACHE) {
          const oldest = downscaledThumbCache.keys().next().value;
          if (oldest) downscaledThumbCache.delete(oldest);
        }
        downscaledThumbCache.set(cacheKey, jpeg);
        resolve(jpeg);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function pushMetadata(metadata: {
  title: string;
  artist: string;
  album: string;
  artwork: MediaImage[];
}) {
  if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata(metadata);
    } catch {
      // Older Android WebView fallback
    }
  }

  if (isNativeCapacitor()) {
    try {
      void NativeMediaSession.setMetadata(metadata).catch(() => {});
    } catch {
      // Ignore native bridge failures
    }
  }
}

/**
 * Low-overhead MediaSession controller for Android Capacitor APKs & browsers:
 * - Only calls setMetadata once per track change using a lightweight 128x128 JPEG thumbnail.
 * - Registers native & web action handlers once via stable callback refs.
 * - Deduplicates setPlaybackState calls so identical states never hit the native bridge.
 * - Only updates setPositionState on discrete events (play, pause, seeked, loadedmetadata, ratechange).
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

  const lastPlaybackStateRef = useRef<MediaSessionPlaybackState | null>(null);
  const lastMetadataKeyRef = useRef<string | null>(null);
  const lastPosRef = useRef<{ duration: number; rate: number; position: number } | null>(null);
  const activeVideoIdRef = useRef<string | null>(null);

  // Keep latest handlers in refs so setActionHandler is registered only once
  const handlersRef = useRef({
    onPreviousTrack,
    onNextTrack,
    onSeek,
    onExplicitPause,
    onExplicitPlay,
  });
  handlersRef.current = {
    onPreviousTrack,
    onNextTrack,
    onSeek,
    onExplicitPause,
    onExplicitPlay,
  };
  activeVideoIdRef.current = activeVideo?.id ?? null;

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
    if (lastPlaybackStateRef.current === state) return;
    lastPlaybackStateRef.current = state;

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

  /**
   * Call ONLY on discrete events: play, pause, seeked, loadedmetadata, ratechange.
   * Android MediaSession interpolates the scrubber smoothly on its own.
   */
  const syncPositionState = useCallback(
    (overridePosition?: number, force = false) => {
      const el = videoRef.current;
      if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return;

      const rawPos = overridePosition !== undefined ? overridePosition : el.currentTime;
      const clampedPos = Math.min(Math.max(Number.isFinite(rawPos) ? rawPos : 0, 0), el.duration);
      const rate = Number.isFinite(el.playbackRate) && el.playbackRate > 0 ? el.playbackRate : 1;

      const prev = lastPosRef.current;
      if (
        !force &&
        prev &&
        Math.abs(prev.duration - el.duration) < 0.2 &&
        prev.rate === rate &&
        Math.abs(prev.position - clampedPos) < 0.5
      ) {
        return;
      }
      lastPosRef.current = { duration: el.duration, rate, position: clampedPos };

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
    },
    [videoRef]
  );

  // Register action handlers ONCE on mount using refs (zero repeated bridge calls)
  useEffect(() => {
    const handlePlay = () => {
      handlersRef.current.onExplicitPlay();
      setPlaybackState('playing');
      syncPositionState(undefined, true);
    };
    const handlePause = () => {
      handlersRef.current.onExplicitPause();
      setPlaybackState('paused');
      syncPositionState(undefined, true);
    };
    const handleStop = () => {
      handlersRef.current.onExplicitPause();
      setPlaybackState('paused');
      syncPositionState(undefined, true);
    };
    const handlePrev = () => handlersRef.current.onPreviousTrack();
    const handleNext = () => handlersRef.current.onNextTrack();
    const handleSeekTo = (seekTime?: number | null) => {
      if (seekTime == null || !Number.isFinite(seekTime)) return;
      handlersRef.current.onSeek(seekTime);
      syncPositionState(seekTime, true);
    };
    const handleSeekBackward = (seekOffset?: number) => {
      const target = Math.max(0, (videoRef.current?.currentTime ?? 0) - (seekOffset ?? 10));
      handlersRef.current.onSeek(target);
      syncPositionState(target, true);
    };
    const handleSeekForward = (seekOffset?: number) => {
      const el = videoRef.current;
      const maxDur = el && Number.isFinite(el.duration) && el.duration > 0 ? el.duration : Infinity;
      const target = Math.min(maxDur, (el?.currentTime ?? 0) + (seekOffset ?? 10));
      handlersRef.current.onSeek(target);
      syncPositionState(target, true);
    };

    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      const safeSetWeb = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
        try {
          navigator.mediaSession.setActionHandler(action, handler);
        } catch {
          // Unsupported action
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

    if (isNativeCapacitor()) {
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
  }, [videoRef, setPlaybackState, syncPositionState]);

  // Call setMetadata ONLY once per track change (with downscaled 128x128 JPEG artwork)
  const syncMediaSession = useCallback(() => {
    if (!activeVideo) {
      if (lastMetadataKeyRef.current !== null) {
        lastMetadataKeyRef.current = null;
        lastPosRef.current = null;
        pushMetadata({ title: '', artist: '', album: '', artwork: [] });
      }
      setPlaybackState('none');
      return;
    }

    const trackKey = `${activeVideo.id}|${activeVideo.title}|${activeVideo.folderName}`;
    if (lastMetadataKeyRef.current === trackKey) {
      return;
    }
    lastMetadataKeyRef.current = trackKey;
    lastPosRef.current = null;

    const baseTitle = activeVideo.title || 'CineLock Video';
    const baseArtist = activeVideo.folderName || 'CineLock';
    const baseAlbum = 'CineLock Offline';

    const cachedThumb = downscaledThumbCache.get(activeVideo.id);
    const fallbackJpeg = getFallbackArtworkDataUri();
    const initialSrc = cachedThumb || fallbackJpeg;

    pushMetadata({
      title: baseTitle,
      artist: baseArtist,
      album: baseAlbum,
      artwork: initialSrc
        ? [{ src: initialSrc, sizes: `${ARTWORK_SIZE}x${ARTWORK_SIZE}`, type: 'image/jpeg' }]
        : [],
    });

    // Downscale video frame thumbnail once asynchronously if not already cached
    const rawThumb = activeVideo.thumbnailDataUrl;
    if (
      !cachedThumb &&
      rawThumb &&
      (rawThumb.startsWith('data:image/') ||
        rawThumb.startsWith('http://') ||
        rawThumb.startsWith('https://'))
    ) {
      const targetId = activeVideo.id;
      void downscaleTo128Jpeg(rawThumb, targetId).then((smallJpeg) => {
        if (!smallJpeg || activeVideoIdRef.current !== targetId) return;
        pushMetadata({
          title: baseTitle,
          artist: baseArtist,
          album: baseAlbum,
          artwork: [{ src: smallJpeg, sizes: `${ARTWORK_SIZE}x${ARTWORK_SIZE}`, type: 'image/jpeg' }],
        });
      });
    }
  }, [activeVideo, setPlaybackState]);

  // Trigger metadata sync when active track changes
  useEffect(() => {
    syncMediaSession();
  }, [syncMediaSession]);

  // Keep Wake Lock & silent keep-alive aligned with active playback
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
  useEffect(() => {
    const attemptResumeIfWanted = () => {
      const el = videoRef.current;
      if (!el || !userWantsPlayRef.current) return;
      if (el.paused && !el.ended) {
        void el.play().catch(() => {});
      }
      setPlaybackState('playing');
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (userWantsPlayRef.current) {
          startSilentKeepAlive();
          setPlaybackState('playing');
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
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [videoRef, userWantsPlayRef, acquireWakeLock, startSilentKeepAlive, setPlaybackState]);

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
