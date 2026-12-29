import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileVideo,
  FolderPlus,
  MoreVertical,
  Music,
  Plus,
  Search,
  Video,
} from 'lucide-react';
import type { VideoRecord } from '../types';
import { formatBytes, formatDuration } from '../utils/format';

interface LibraryViewProps {
  videos: VideoRecord[];
  activeVideoId: string | null;
  isPlaying: boolean;
  isImporting: boolean;
  importProgress: { done: number; total: number } | null;
  onSelectVideo: (video: VideoRecord) => void;
  onLongPressVideo: (video: VideoRecord) => void;
  onOpenManage: () => void;
  onIncludeFolder: () => void;
  onIncludeVideos: () => void;
}

type SortMode = 'az' | 'recent' | 'duration';

const LONG_PRESS_MS = 500;
const SCROLL_CANCEL_PX = 8;
const STICKY_HEADER_OFFSET = 72;

const INDEX_LETTERS = [
  '#',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'M',
  'N',
  'O',
  'P',
  'Q',
  'R',
  'S',
  'T',
  'U',
  'V',
  'W',
  'X',
  'Y',
  'Z',
];

function getIndexLetter(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return '#';
  const normalized = trimmed[0]
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  return normalized >= 'A' && normalized <= 'Z' ? normalized : '#';
}

function compareAlpha(a: VideoRecord, b: VideoRecord): number {
  const bucketA = getIndexLetter(a.title);
  const bucketB = getIndexLetter(b.title);
  if (bucketA !== bucketB) {
    if (bucketA === '#') return -1;
    if (bucketB === '#') return 1;
    return bucketA.localeCompare(bucketB);
  }
  return a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' });
}

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: 'az', label: 'A–Z' },
  { value: 'recent', label: 'Recent' },
  { value: 'duration', label: 'Duration' },
];

export function LibraryView({
  videos,
  activeVideoId,
  isPlaying,
  isImporting,
  importProgress,
  onSelectVideo,
  onLongPressVideo,
  onOpenManage,
  onIncludeFolder,
  onIncludeVideos,
}: LibraryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [folderFilter, setFolderFilter] = useState<string>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('az');
  const [scrubLetter, setScrubLetter] = useState<string | null>(null);
  const [bubbleVisible, setBubbleVisible] = useState(false);

  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const longPressedRef = useRef(false);
  const indexBarRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lastJumpedLetterRef = useRef<string | null>(null);
  const bubbleHideTimerRef = useRef<number | null>(null);
  const isScrubbingRef = useRef(false);
  const pendingJumpLetterRef = useRef<string | null>(null);

  const clearLongPress = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPosRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      clearLongPress();
      if (bubbleHideTimerRef.current !== null) {
        window.clearTimeout(bubbleHideTimerRef.current);
      }
    };
  }, [clearLongPress]);

  const handleRowPointerDown = (video: VideoRecord, e: React.PointerEvent) => {
    if (isScrubbingRef.current) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    longPressedRef.current = false;
    clearLongPress();
    startPosRef.current = { x: e.clientX, y: e.clientY };

    timerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      timerRef.current = null;
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(15);
        } catch {
          // Ignore if vibration blocked
        }
      }
      onLongPressVideo(video);
    }, LONG_PRESS_MS);
  };

  const handleRowPointerMove = (e: React.PointerEvent) => {
    const start = startPosRef.current;
    if (!start) return;
    const dx = Math.abs(e.clientX - start.x);
    const dy = Math.abs(e.clientY - start.y);
    if (dx > SCROLL_CANCEL_PX || dy > SCROLL_CANCEL_PX) {
      clearLongPress();
    }
  };

  const handleRowClick = (video: VideoRecord) => {
    if (isScrubbingRef.current) return;
    if (longPressedRef.current) {
      longPressedRef.current = false;
      return;
    }
    onSelectVideo(video);
  };

  const folderNames = useMemo(
    () => Array.from(new Set(videos.map((v) => v.folderName))).sort(),
    [videos]
  );

  const sortedAndFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = videos.filter((video) => {
      const matchesFolder = folderFilter === 'ALL' || video.folderName === folderFilter;
      const matchesQuery =
        !q ||
        video.title.toLowerCase().includes(q) ||
        video.folderName.toLowerCase().includes(q);
      return matchesFolder && matchesQuery;
    });

    if (sortMode === 'az') {
      return [...list].sort(compareAlpha);
    }
    if (sortMode === 'recent') {
      return [...list].sort((a, b) => b.addedAt - a.addedAt);
    }
    return [...list].sort((a, b) => b.durationSec - a.durationSec);
  }, [videos, folderFilter, searchQuery, sortMode]);

  const sections = useMemo(() => {
    if (sortMode !== 'az') {
      return [{ key: 'ALL', label: null as string | null, items: sortedAndFiltered }];
    }
    const groups: { key: string; label: string | null; items: VideoRecord[] }[] = [];
    for (const video of sortedAndFiltered) {
      const letter = getIndexLetter(video.title);
      const last = groups[groups.length - 1];
      if (!last || last.key !== letter) {
        groups.push({ key: letter, label: letter, items: [video] });
      } else {
        last.items.push(video);
      }
    }
    return groups;
  }, [sortedAndFiltered, sortMode]);

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    for (const video of sortedAndFiltered) {
      set.add(getIndexLetter(video.title));
    }
    return set;
  }, [sortedAndFiltered]);

  const jumpToLetter = useCallback(
    (letter: string, vibrateOnChange: boolean) => {
      if (bubbleHideTimerRef.current !== null) {
        window.clearTimeout(bubbleHideTimerRef.current);
        bubbleHideTimerRef.current = null;
      }
      setScrubLetter(letter);
      setBubbleVisible(true);

      if (sortMode !== 'az') {
        pendingJumpLetterRef.current = letter;
        setSortMode('az');
        return;
      }

      const el = sectionRefs.current[letter];
      if (el && lastJumpedLetterRef.current !== letter) {
        lastJumpedLetterRef.current = letter;
        const rect = el.getBoundingClientRect();
        const targetTop = Math.max(0, rect.top + window.scrollY - STICKY_HEADER_OFFSET);
        window.scrollTo({ top: targetTop, behavior: 'auto' });

        if (vibrateOnChange && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(6);
          } catch {
            // Ignore if vibration blocked
          }
        }
      }
    },
    [sortMode]
  );

  useEffect(() => {
    if (sortMode !== 'az' || !pendingJumpLetterRef.current) return;
    const targetLetter = pendingJumpLetterRef.current;
    pendingJumpLetterRef.current = null;
    jumpToLetter(targetLetter, true);
  }, [sortMode, sections, jumpToLetter]);

  const letterFromClientY = useCallback((clientY: number): string | null => {
    const bar = indexBarRef.current;
    if (!bar) return null;
    const rect = bar.getBoundingClientRect();
    if (rect.height <= 0) return null;
    const ratio = (clientY - rect.top) / rect.height;
    const clamped = Math.max(0, Math.min(INDEX_LETTERS.length - 1, Math.floor(ratio * INDEX_LETTERS.length)));
    return INDEX_LETTERS[clamped];
  }, []);

  const handleIndexPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    clearLongPress();
    isScrubbingRef.current = true;
    lastJumpedLetterRef.current = null;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture issues
    }

    const letter = letterFromClientY(e.clientY);
    if (letter) {
      if (sortMode !== 'az') {
        pendingJumpLetterRef.current = letter;
        setSortMode('az');
        setScrubLetter(letter);
        setBubbleVisible(true);
      } else {
        jumpToLetter(letter, true);
      }
    }
  };

  const handleIndexPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const letter = letterFromClientY(e.clientY);
    if (letter) {
      jumpToLetter(letter, true);
    }
  };

  const endIndexScrub = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) return;
    if (e) {
      e.stopPropagation();
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    }
    isScrubbingRef.current = false;
    lastJumpedLetterRef.current = null;
    setBubbleVisible(false);
    bubbleHideTimerRef.current = window.setTimeout(() => {
      setScrubLetter(null);
      bubbleHideTimerRef.current = null;
    }, 180);
  };

  const showIndexBar = videos.length > 0 && sortedAndFiltered.length > 0;
  const scrubLetterAvailable = scrubLetter !== null && availableLetters.has(scrubLetter);

  return (
    <div className="space-y-4 pb-28">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#F2F4F8] sm:text-3xl">
            Video Library
          </h1>
          <p className="mt-0.5 text-sm text-slate-600 tabular-nums dark:text-[#94A0B4]">
            {videos.length} {videos.length === 1 ? 'video' : 'videos'} stored locally
            {videos.length > 0 ? ' · Hold or tap ⋮ for options' : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-[#94A0B4]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter videos"
              aria-label="Filter videos"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0891B2] focus:outline-none dark:border-[#222734] dark:bg-[#0D0F14] dark:text-[#F2F4F8] dark:placeholder:text-[#647084] dark:focus:border-[#22D3EE]"
            />
          </div>
          <button
            type="button"
            onClick={onOpenManage}
            aria-label="Add or exclude folders and videos"
            className="hidden min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0891B2] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 sm:inline-flex dark:bg-[#22D3EE] dark:text-black"
          >
            <Plus className="h-4 w-4" />
            Add or Exclude
          </button>
        </div>
      </div>

      {isImporting && importProgress && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#0891B2] tabular-nums dark:border-[#222734] dark:bg-[#0D0F14] dark:text-[#22D3EE]">
          Importing local video files ({importProgress.done} of {importProgress.total})…
        </div>
      )}

      {videos.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {folderNames.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setFolderFilter('ALL')}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    folderFilter === 'ALL'
                      ? 'bg-[#0891B2] text-white dark:bg-[#22D3EE] dark:text-black'
                      : 'border border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-transparent dark:bg-[#0D0F14] dark:text-[#94A0B4] dark:hover:text-[#F2F4F8]'
                  }`}
                >
                  All folders
                </button>
                {folderNames.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setFolderFilter(name)}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      folderFilter === name
                        ? 'bg-[#0891B2] text-white dark:bg-[#22D3EE] dark:text-black'
                        : 'border border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-transparent dark:bg-[#0D0F14] dark:text-[#94A0B4] dark:hover:text-[#F2F4F8]'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </>
            )}
          </div>

          <div
            role="group"
            aria-label="Sort videos"
            className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 dark:border-[#222734] dark:bg-[#0D0F14]"
          >
            {SORT_OPTIONS.map((opt) => {
              const active = sortMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSortMode(opt.value)}
                  className={`min-h-[32px] rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#0891B2] text-white dark:bg-[#22D3EE] dark:text-black'
                      : 'text-slate-600 hover:text-slate-900 dark:text-[#94A0B4] dark:hover:text-[#F2F4F8]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {videos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center transition-colors duration-200 dark:border-[#222734] dark:bg-[#0D0F14]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-[#0891B2] dark:bg-[#151821] dark:text-[#22D3EE]">
            <Video className="h-7 w-7" />
          </div>
          <h2 className="mt-5 font-display text-lg font-semibold text-slate-900 dark:text-[#F2F4F8]">
            Your local library is empty
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-[#94A0B4]">
            Add a folder of music videos or pick MP4 files from your device. Everything stays stored locally inside CineLock for instant offline playback.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onIncludeFolder}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0891B2] px-5 text-sm font-semibold text-white hover:opacity-90 whitespace-nowrap dark:bg-[#22D3EE] dark:text-black"
            >
              <FolderPlus className="h-4 w-4" />
              Add Folder
            </button>
            <button
              type="button"
              onClick={onIncludeVideos}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 text-sm font-medium text-slate-900 hover:border-[#0891B2]/50 whitespace-nowrap dark:border-[#222734] dark:bg-[#151821] dark:text-[#F2F4F8] dark:hover:border-[#22D3EE]/50"
            >
              <FileVideo className="h-4 w-4" />
              Add Videos
            </button>
          </div>
        </div>
      ) : sortedAndFiltered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-600 dark:border-[#222734] dark:bg-[#0D0F14] dark:text-[#94A0B4]">
          No videos match your filter.
        </div>
      ) : (
        <div className="relative flex items-start gap-1.5 sm:gap-3">
          {/* Left-Side Vertical A–Z Fast-Scroll Index Bar */}
          {showIndexBar && (
            <div
              ref={indexBarRef}
              role="slider"
              aria-label="Fast-scroll alphabet index"
              aria-valuemin={0}
              aria-valuemax={INDEX_LETTERS.length - 1}
              aria-valuenow={scrubLetter ? INDEX_LETTERS.indexOf(scrubLetter) : 0}
              aria-valuetext={scrubLetter ?? 'A'}
              tabIndex={0}
              onPointerDown={handleIndexPointerDown}
              onPointerMove={handleIndexPointerMove}
              onPointerUp={endIndexScrub}
              onPointerCancel={endIndexScrub}
              onKeyDown={(e) => {
                const currentIdx = scrubLetter ? INDEX_LETTERS.indexOf(scrubLetter) : 0;
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  const next = INDEX_LETTERS[Math.min(INDEX_LETTERS.length - 1, currentIdx + 1)];
                  if (sortMode !== 'az') setSortMode('az');
                  jumpToLetter(next, false);
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  const prev = INDEX_LETTERS[Math.max(0, currentIdx - 1)];
                  if (sortMode !== 'az') setSortMode('az');
                  jumpToLetter(prev, false);
                }
              }}
              onKeyUp={() => {
                setBubbleVisible(false);
                bubbleHideTimerRef.current = window.setTimeout(() => {
                  setScrubLetter(null);
                }, 180);
              }}
              className="sticky top-[68px] z-20 -ml-2 flex h-[calc(100dvh-204px)] min-h-[340px] max-h-[620px] w-6 shrink-0 cursor-ns-resize touch-none select-none flex-col items-center justify-between rounded-full border border-slate-200/80 bg-white/85 py-1.5 backdrop-blur-sm focus-visible:outline-2 focus-visible:outline-[#0891B2] sm:ml-0 sm:w-7 dark:border-[#1E2433] dark:bg-[#0B0D12]/90 dark:focus-visible:outline-[#22D3EE]"
            >
              {INDEX_LETTERS.map((letter) => {
                const hasItems = availableLetters.has(letter);
                const isScrubActive = scrubLetter === letter && bubbleVisible;
                return (
                  <span
                    key={letter}
                    aria-hidden="true"
                    className={`flex h-[11px] w-full items-center justify-center text-[9.5px] leading-none transition-transform sm:text-[10px] ${
                      isScrubActive
                        ? 'scale-125 font-bold text-[#0891B2] dark:text-[#22D3EE]'
                        : hasItems
                        ? 'font-semibold text-slate-700 dark:text-[#CBD5E1]'
                        : 'font-normal text-slate-300 dark:text-[#333A4C]'
                    }`}
                  >
                    {letter}
                  </span>
                );
              })}
            </div>
          )}

          {/* Classic MP3-Player Single-Column Vertical Track List */}
          <div className="min-w-0 flex-1 overflow-clip rounded-2xl border border-slate-200 bg-white dark:border-[#1E2433] dark:bg-[#06070A]">
            {sections.map((section) => (
              <div
                key={section.key}
                ref={(el) => {
                  if (section.label) {
                    sectionRefs.current[section.label] = el;
                  }
                }}
                className="scroll-mt-20"
              >
                {section.label && (
                  <div className="sticky top-14 z-10 flex items-center justify-between border-b border-slate-100 bg-slate-50/95 px-3.5 py-1.5 text-[11px] font-bold tracking-wider text-[#0891B2] backdrop-blur-sm dark:border-[#151924] dark:bg-[#0D1017]/95 dark:text-[#22D3EE]">
                    <span>{section.label}</span>
                    <span className="font-mono text-[10px] font-medium text-slate-400 tabular-nums dark:text-[#647084]">
                      {section.items.length}
                    </span>
                  </div>
                )}

                <div className="divide-y divide-slate-100 dark:divide-[#151924]">
                  {section.items.map((video) => {
                    const isActive = video.id === activeVideoId;
                    return (
                      <div
                        key={video.id}
                        onPointerDown={(e) => handleRowPointerDown(video, e)}
                        onPointerMove={handleRowPointerMove}
                        onPointerUp={clearLongPress}
                        onPointerCancel={clearLongPress}
                        onPointerLeave={clearLongPress}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          clearLongPress();
                          onLongPressVideo(video);
                        }}
                        className={`group flex min-h-[72px] select-none items-center gap-3 px-3 py-2.5 transition-colors sm:px-3.5 ${
                          isActive
                            ? 'bg-cyan-50/60 dark:bg-[#0E161E]'
                            : 'hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-[#0D1017] dark:active:bg-[#141924]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleRowClick(video)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0891B2] dark:focus-visible:outline-[#22D3EE]"
                        >
                          {/* Left-Side Square Rounded Thumbnail / Icon */}
                          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200/80 dark:bg-[#11151F] dark:ring-[#222838]">
                            {video.thumbnailDataUrl ? (
                              <img
                                src={video.thumbnailDataUrl}
                                alt={video.title}
                                draggable={false}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-[#121622] dark:to-[#050608]">
                                <Music className="h-5 w-5 text-[#0891B2] dark:text-[#22D3EE]" />
                              </div>
                            )}

                            {/* Active Track Animated Equalizer Overlay */}
                            {isActive ? (
                              <div className="absolute inset-0 flex items-center justify-center bg-black/65">
                                <div
                                  aria-label={isPlaying ? 'Now playing' : 'Current track paused'}
                                  className="flex h-5 items-end gap-[3px]"
                                >
                                  <span
                                    className={`block h-full w-[3px] rounded-full bg-[#22D3EE] ${
                                      isPlaying ? 'cinelock-eq-bar' : 'scale-y-50'
                                    }`}
                                  />
                                  <span
                                    className={`block h-full w-[3px] rounded-full bg-[#22D3EE] ${
                                      isPlaying ? 'cinelock-eq-bar cinelock-eq-bar-2' : 'scale-y-75'
                                    }`}
                                  />
                                  <span
                                    className={`block h-full w-[3px] rounded-full bg-[#22D3EE] ${
                                      isPlaying ? 'cinelock-eq-bar cinelock-eq-bar-3' : 'scale-y-[0.4]'
                                    }`}
                                  />
                                </div>
                              </div>
                            ) : (
                              <div className="absolute bottom-1 right-1 rounded bg-black/80 px-1 py-0.5 font-mono text-[9.5px] font-medium leading-none text-[#F2F4F8] tabular-nums">
                                {formatDuration(video.durationSec)}
                              </div>
                            )}
                          </div>

                          {/* Right-Side Title & Details */}
                          <div className="min-w-0 flex-1">
                            <div
                              className={`line-clamp-2 font-display text-[14.5px] font-semibold leading-snug sm:text-[15px] ${
                                isActive
                                  ? 'text-[#0891B2] dark:text-[#22D3EE]'
                                  : 'text-slate-900 dark:text-[#F2F4F8]'
                              }`}
                            >
                              {video.title}
                            </div>
                            <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 tabular-nums dark:text-[#8E9AAF]">
                              <span className="truncate">{video.folderName}</span>
                              <span aria-hidden="true">·</span>
                              <span className="shrink-0">{formatBytes(video.sizeBytes)}</span>
                              {isActive && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="shrink-0 font-mono text-[11px] text-[#0891B2] dark:text-[#22D3EE]">
                                    {formatDuration(video.durationSec)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>

                        {/* Far-Right Three-Dot Action Menu */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            clearLongPress();
                            onLongPressVideo(video);
                          }}
                          onPointerDown={(e) => e.stopPropagation()}
                          aria-label={`More options for ${video.title}`}
                          title="More options"
                          className="flex min-h-[44px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-[#7E8AA0] dark:hover:bg-[#161B26] dark:hover:text-[#F2F4F8]"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Center Floating Letter Preview Bubble while Scrubbing */}
      {scrubLetter !== null && (
        <div
          aria-live="polite"
          className={`pointer-events-none fixed inset-0 z-50 flex items-center justify-center transition-opacity duration-150 ${
            bubbleVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div
            className={`flex h-20 w-20 items-center justify-center rounded-2xl border shadow-2xl backdrop-blur-md transition-transform duration-150 ${
              bubbleVisible ? 'scale-100' : 'scale-90'
            } ${
              scrubLetterAvailable
                ? 'border-[#0891B2]/50 bg-white/95 text-[#0891B2] dark:border-[#22D3EE]/50 dark:bg-[#0D0F14]/95 dark:text-[#22D3EE]'
                : 'border-slate-300/70 bg-white/90 text-slate-400 dark:border-[#262D3F] dark:bg-[#0D0F14]/90 dark:text-[#647084]'
            }`}
          >
            <span className="font-display text-4xl font-bold leading-none">
              {scrubLetter}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
