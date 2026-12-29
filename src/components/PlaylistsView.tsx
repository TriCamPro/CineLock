import { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ListMusic,
  Pencil,
  Play,
  Plus,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import type { Playlist, VideoRecord } from '../types';
import { formatDuration } from '../utils/format';

interface PlaylistsViewProps {
  playlists: Playlist[];
  videos: VideoRecord[];
  activePlaylistId: string | null;
  activeVideoId: string | null;
  onCreatePlaylist: (name: string) => void;
  onRenamePlaylist: (id: string, name: string) => void;
  onDeletePlaylist: (id: string) => void;
  onAddVideoToPlaylist: (playlistId: string, videoId: string) => void;
  onRemoveVideoFromPlaylist: (playlistId: string, videoId: string) => void;
  onReorderPlaylist: (playlistId: string, fromIndex: number, toIndex: number) => void;
  onPlayFromPlaylist: (playlistId: string, video: VideoRecord, shuffle?: boolean) => void;
}

export function PlaylistsView({
  playlists,
  videos,
  activePlaylistId,
  activeVideoId,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onAddVideoToPlaylist,
  onRemoveVideoFromPlaylist,
  onReorderPlaylist,
  onPlayFromPlaylist,
}: PlaylistsViewProps) {
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [showAddPicker, setShowAddPicker] = useState(false);

  const videoMap = new Map(videos.map((v) => [v.id, v]));
  const selectedPlaylist = playlists.find((p) => p.id === selectedPlaylistId) ?? null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed);
    setNewName('');
  };

  const handleRenameSubmit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const trimmed = renameDraft.trim();
    if (!trimmed) return;
    onRenamePlaylist(id, trimmed);
    setEditingId(null);
    setRenameDraft('');
  };

  if (selectedPlaylist) {
    const items = selectedPlaylist.videoIds
      .map((id) => videoMap.get(id))
      .filter((v): v is VideoRecord => Boolean(v));

    const totalSec = items.reduce((sum, v) => sum + (v.durationSec || 0), 0);
    const availableToAdd = videos.filter((v) => !selectedPlaylist.videoIds.includes(v.id));

    return (
      <div className="mx-auto w-full max-w-4xl space-y-6 pb-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedPlaylistId(null)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#94A0B4] dark:hover:bg-[#0D0F14] dark:hover:text-[#F2F4F8]"
          >
            <ArrowLeft className="h-4 w-4" />
            All Playlists
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingId(selectedPlaylist.id);
                setRenameDraft(selectedPlaylist.name);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:text-slate-900 dark:border-[#222734] dark:bg-[#0D0F14] dark:text-[#94A0B4] dark:hover:text-[#F2F4F8]"
            >
              <Pencil className="h-3.5 w-3.5" />
              Rename
            </button>
            <button
              type="button"
              onClick={() => {
                onDeletePlaylist(selectedPlaylist.id);
                setSelectedPlaylistId(null);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-red-600 hover:border-red-400 dark:border-[#222734] dark:bg-[#0D0F14] dark:text-[#F87171] dark:hover:border-[#F87171]/50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#222734] dark:bg-[#0D0F14]">
          {editingId === selectedPlaylist.id ? (
            <form
              onSubmit={(e) => handleRenameSubmit(e, selectedPlaylist.id)}
              className="flex gap-2"
            >
              <input
                type="text"
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                autoFocus
                className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-[#0891B2] focus:outline-none dark:border-[#222734] dark:bg-black dark:text-[#F2F4F8] dark:focus:border-[#22D3EE]"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-[#0891B2] px-4 text-sm font-semibold text-white dark:bg-[#22D3EE] dark:text-black"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm text-slate-600 dark:border-[#222734] dark:text-[#94A0B4]"
              >
                Cancel
              </button>
            </form>
          ) : (
            <div>
              <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-[#F2F4F8]">
                {selectedPlaylist.name}
              </h1>
              <p className="mt-1 text-sm text-slate-600 tabular-nums dark:text-[#94A0B4]">
                {items.length} {items.length === 1 ? 'video' : 'videos'} · {formatDuration(totalSec)}
              </p>
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => onPlayFromPlaylist(selectedPlaylist.id, items[0], false)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0891B2] px-5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40 dark:bg-[#22D3EE] dark:text-black"
            >
              <Play className="h-4 w-4 fill-current" />
              Play All
            </button>
            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => {
                const pick = items[Math.floor(Math.random() * items.length)];
                onPlayFromPlaylist(selectedPlaylist.id, pick, true);
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-900 hover:border-[#0891B2]/50 disabled:opacity-40 dark:border-[#222734] dark:bg-[#151821] dark:text-[#F2F4F8] dark:hover:border-[#22D3EE]/50"
            >
              <Shuffle className="h-4 w-4" />
              Shuffle
            </button>
            <button
              type="button"
              onClick={() => setShowAddPicker(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-900 hover:border-[#0891B2]/50 dark:border-[#222734] dark:bg-[#151821] dark:text-[#F2F4F8] dark:hover:border-[#22D3EE]/50"
            >
              <Plus className="h-4 w-4" />
              Add Videos
            </button>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-600 dark:border-[#222734] dark:bg-[#0D0F14] dark:text-[#94A0B4]">
            This playlist is empty. Tap &ldquo;Add Videos&rdquo; or press and hold any video in Library to add it here.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-[#222734] dark:border-[#222734] dark:bg-[#0D0F14]">
            {items.map((video, idx) => {
              const isActive =
                activePlaylistId === selectedPlaylist.id && activeVideoId === video.id;
              return (
                <div
                  key={video.id}
                  className="flex min-h-[68px] items-center gap-3 px-4 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onPlayFromPlaylist(selectedPlaylist.id, video, false)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div className="h-11 w-[72px] shrink-0 overflow-hidden rounded-lg bg-slate-900 dark:bg-black">
                      {video.thumbnailDataUrl && (
                        <img
                          src={video.thumbnailDataUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div
                        className={`truncate text-sm font-semibold ${
                          isActive
                            ? 'text-[#0891B2] dark:text-[#22D3EE]'
                            : 'text-slate-900 dark:text-[#F2F4F8]'
                        }`}
                      >
                        {video.title}
                      </div>
                      <div className="text-xs text-slate-600 tabular-nums dark:text-[#94A0B4]">
                        {video.folderName} · {formatDuration(video.durationSec)}
                      </div>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onReorderPlaylist(selectedPlaylist.id, idx, idx - 1)}
                      aria-label={`Move ${video.title} up`}
                      className="flex min-h-[40px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-25 dark:text-[#94A0B4] dark:hover:bg-[#151821]"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      onClick={() => onReorderPlaylist(selectedPlaylist.id, idx, idx + 1)}
                      aria-label={`Move ${video.title} down`}
                      className="flex min-h-[40px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-25 dark:text-[#94A0B4] dark:hover:bg-[#151821]"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveVideoFromPlaylist(selectedPlaylist.id, video.id)}
                      aria-label={`Remove ${video.title} from playlist`}
                      className="flex min-h-[40px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-red-600 dark:text-[#94A0B4] dark:hover:bg-[#151821] dark:hover:text-[#F87171]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {showAddPicker && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm dark:bg-black/75 sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Add videos to playlist"
            onClick={() => setShowAddPicker(false)}
          >
            <div
              className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white px-5 pb-6 pt-3 dark:border-[#222734] dark:bg-[#0D0F14] sm:rounded-2xl sm:p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F2F4F8]">
                  Add videos to {selectedPlaylist.name}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddPicker(false)}
                  aria-label="Close"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-[#94A0B4] dark:hover:bg-[#151821]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {availableToAdd.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-600 dark:text-[#94A0B4]">
                  All library videos are already in this playlist.
                </p>
              ) : (
                <div className="mt-3 max-h-72 divide-y divide-slate-200 overflow-y-auto dark:divide-[#222734]">
                  {availableToAdd.map((video) => (
                    <button
                      key={video.id}
                      type="button"
                      onClick={() => onAddVideoToPlaylist(selectedPlaylist.id, video.id)}
                      className="flex min-h-[52px] w-full items-center justify-between gap-3 py-2 text-left"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-900 dark:text-[#F2F4F8]">
                          {video.title}
                        </div>
                        <div className="text-xs text-slate-600 tabular-nums dark:text-[#94A0B4]">
                          {video.folderName} · {formatDuration(video.durationSec)}
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-medium text-[#0891B2] dark:text-[#22D3EE]">
                        Add
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => setShowAddPicker(false)}
                className="mt-4 min-h-[44px] w-full rounded-xl bg-[#0891B2] text-sm font-semibold text-white dark:bg-[#22D3EE] dark:text-black"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 pb-28">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#F2F4F8] sm:text-3xl">
          Playlists
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-[#94A0B4]">
          Group your local music videos and MP4s for continuous MP3-style listening.
        </p>
      </div>

      <form onSubmit={handleCreate} className="flex gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Create a new playlist (e.g. Late Night Mix)"
          aria-label="New playlist name"
          className="min-h-[46px] flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0891B2] focus:outline-none dark:border-[#222734] dark:bg-[#0D0F14] dark:text-[#F2F4F8] dark:placeholder:text-[#647084] dark:focus:border-[#22D3EE]"
        />
        <button
          type="submit"
          className="inline-flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-xl bg-[#0891B2] px-5 text-sm font-semibold text-white hover:opacity-90 whitespace-nowrap dark:bg-[#22D3EE] dark:text-black"
        >
          <Plus className="h-4 w-4" />
          Create
        </button>
      </form>

      {playlists.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-[#222734] dark:bg-[#0D0F14]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-[#0891B2] dark:bg-[#151821] dark:text-[#22D3EE]">
            <ListMusic className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-[#F2F4F8]">
            No playlists yet
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-slate-600 dark:text-[#94A0B4]">
            Create a playlist above, or press and hold any video in your Library to add it right away.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {playlists.map((pl) => {
            const items = pl.videoIds
              .map((id) => videoMap.get(id))
              .filter((v): v is VideoRecord => Boolean(v));
            const totalSec = items.reduce((sum, v) => sum + (v.durationSec || 0), 0);
            const cover = items.find((v) => v.thumbnailDataUrl)?.thumbnailDataUrl ?? null;
            const isPlayingThis = activePlaylistId === pl.id;

            return (
              <div
                key={pl.id}
                className={`flex items-center gap-3.5 rounded-2xl border p-3.5 transition-colors ${
                  isPlayingThis
                    ? 'border-[#0891B2] bg-cyan-50/40 dark:border-[#22D3EE]/70 dark:bg-[#151821]'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-[#222734] dark:bg-[#0D0F14] dark:hover:border-[#353C4E]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedPlaylistId(pl.id)}
                  className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                >
                  <div className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-900 dark:bg-black">
                    {cover ? (
                      <img src={cover} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <ListMusic className="h-6 w-6 text-[#22D3EE]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`truncate font-display text-base font-semibold ${
                        isPlayingThis
                          ? 'text-[#0891B2] dark:text-[#22D3EE]'
                          : 'text-slate-900 dark:text-[#F2F4F8]'
                      }`}
                    >
                      {pl.name}
                    </div>
                    <div className="mt-1 text-xs text-slate-600 tabular-nums dark:text-[#94A0B4]">
                      {items.length} {items.length === 1 ? 'video' : 'videos'} · {formatDuration(totalSec)}
                    </div>
                  </div>
                </button>

                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onPlayFromPlaylist(pl.id, items[0], false)}
                    aria-label={`Play playlist ${pl.name}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0891B2] text-white hover:opacity-90 dark:bg-[#22D3EE] dark:text-black"
                  >
                    <Play className="h-4 w-4 translate-x-0.5 fill-current" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
