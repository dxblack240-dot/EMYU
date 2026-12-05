import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Disc3,
  Headphones,
  ListPlus,
  Play,
  Plus,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { formatDuration } from '../data/catalog';
import { getThumbnailDataUrl } from '../media/proceduralMedia';
import type { AlbumItem, MediaItem, PlaybackMode } from '../types/media';

interface AlbumSectionProps {
  albums: AlbumItem[];
  allItems: MediaItem[];
  itemsById: Map<string, MediaItem>;
  activeItemId: string | null;
  isPlaying: boolean;
  selectedAlbumId: string | null;
  onSelectAlbum: (albumId: string | null) => void;
  onCreateAlbum: (data: {
    title: string;
    artist: string;
    year: string;
    description: string;
  }) => void;
  onDeleteAlbum: (albumId: string) => void;
  onToggleTrackInAlbum: (albumId: string, trackId: string) => void;
  onPlayAlbum: (album: AlbumItem, shufflePlay: boolean) => void;
  onPlayTrack: (item: MediaItem, mode: PlaybackMode, openFull: boolean) => void;
  onAddToQueue: (item: MediaItem) => void;
}

const AlbumCover: React.FC<{
  album: AlbumItem;
  tracks: MediaItem[];
  sizeClass?: string;
}> = ({ album, tracks, sizeClass = 'aspect-square w-full' }) => {
  const thumbs = tracks
    .slice(0, 4)
    .map((t) => getThumbnailDataUrl(t))
    .filter(Boolean);

  if (thumbs.length >= 4) {
    return (
      <div
        className={`${sizeClass} rounded-xl overflow-hidden grid grid-cols-2 grid-rows-2 bg-[#121216] border border-[#27272f]`}
      >
        {thumbs.slice(0, 4).map((src, i) => (
          <img
            key={i}
            src={src}
            alt={album.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ))}
      </div>
    );
  }

  if (thumbs.length >= 1) {
    return (
      <div
        className={`${sizeClass} rounded-xl overflow-hidden bg-[#121216] border border-[#27272f]`}
      >
        <img
          src={thumbs[0]}
          alt={album.title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl overflow-hidden flex flex-col items-center justify-center border border-[#27272f]`}
      style={{
        background: `linear-gradient(135deg, ${album.accentColor}33 0%, #141418 75%)`,
      }}
    >
      <Disc3 className="w-12 h-12 text-[#d4d4d8]/75" />
    </div>
  );
};

export const AlbumSection: React.FC<AlbumSectionProps> = ({
  albums,
  allItems,
  itemsById,
  activeItemId,
  isPlaying,
  selectedAlbumId,
  onSelectAlbum,
  onCreateAlbum,
  onDeleteAlbum,
  onToggleTrackInAlbum,
  onPlayAlbum,
  onPlayTrack,
  onAddToQueue,
}) => {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [description, setDescription] = useState('');
  const [manageTracks, setManageTracks] = useState(false);
  const [trackSearch, setTrackSearch] = useState('');

  const selectedAlbum = useMemo(
    () => albums.find((a) => a.id === selectedAlbumId) ?? null,
    [albums, selectedAlbumId]
  );

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreateAlbum({
      title: title.trim(),
      artist: artist.trim() || 'Koleksi Pribadi',
      year: year.trim() || String(new Date().getFullYear()),
      description: description.trim() || 'Album pilihan di EMYU.',
    });
    setTitle('');
    setArtist('');
    setDescription('');
    setShowCreateForm(false);
  };

  if (selectedAlbum) {
    const albumTracks = selectedAlbum.itemIds
      .map((id) => itemsById.get(id))
      .filter((x): x is MediaItem => Boolean(x));
    const totalSec = albumTracks.reduce((acc, t) => acc + (t.durationSec || 0), 0);

    const pickerItems = allItems.filter((it) => {
      const q = trackSearch.trim().toLowerCase();
      if (!q) return true;
      return it.title.toLowerCase().includes(q) || it.channel.toLowerCase().includes(q);
    });

    return (
      <section className="flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setManageTracks(false);
              onSelectAlbum(null);
            }}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#18181c] hover:bg-[#232329] text-xs sm:text-sm font-medium text-[#f4f4f6] inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Semua Album</span>
          </button>

          {!selectedAlbum.isSystem && (
            <button
              type="button"
              onClick={() => onDeleteAlbum(selectedAlbum.id)}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#18181c] hover:bg-[#2b1a1d] text-xs font-medium text-[#fca5a5] inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus Album</span>
            </button>
          )}
        </div>

        {/* Album Hero */}
        <div className="p-5 sm:p-6 rounded-2xl bg-[#16161b] border border-[#232329] flex flex-col sm:flex-row gap-5 items-start sm:items-end">
          <AlbumCover
            album={selectedAlbum}
            tracks={albumTracks}
            sizeClass="w-36 h-36 sm:w-44 sm:h-44 shrink-0"
          />

          <div className="flex-1 min-w-0 flex flex-col gap-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#ef4444]">
              Album
            </div>
            <h1 className="font-display font-extrabold text-xl sm:text-3xl text-white leading-tight">
              {selectedAlbum.title}
            </h1>
            <div className="text-xs sm:text-sm text-[#a1a1aa]">
              <span className="text-[#e4e4e7] font-medium">{selectedAlbum.artist}</span>
              <span aria-hidden="true"> · </span>
              <span>{selectedAlbum.year}</span>
              <span aria-hidden="true"> · </span>
              <span>{albumTracks.length} trek</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono-num">{formatDuration(totalSec)}</span>
            </div>
            <p className="text-xs sm:text-sm text-[#d4d4d8] max-w-2xl">
              {selectedAlbum.description}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onPlayAlbum(selectedAlbum, false)}
                className="min-h-[42px] px-4 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Headphones className="w-4 h-4" />
                <span>Putar Album (Latar)</span>
              </button>
              <button
                type="button"
                onClick={() => onPlayAlbum(selectedAlbum, true)}
                className="min-h-[42px] px-4 rounded-xl bg-[#232329] hover:bg-[#2d2d35] text-[#f4f4f6] text-xs sm:text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Shuffle className="w-4 h-4" />
                <span>Putar Acak</span>
              </button>
              <button
                type="button"
                onClick={() => setManageTracks((prev) => !prev)}
                className="min-h-[42px] px-4 rounded-xl bg-[#232329] hover:bg-[#2d2d35] text-[#f4f4f6] text-xs sm:text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>{manageTracks ? 'Tutup Pengelola' : 'Kelola Trek'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Inline Track Picker */}
        {manageTracks && (
          <div className="p-4 rounded-2xl bg-[#16161b] border border-[#27272f] flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs sm:text-sm font-semibold text-white">
                Tambahkan lagu offline atau video YouTube ke album ini
              </div>
              <input
                type="search"
                value={trackSearch}
                onChange={(e) => setTrackSearch(e.target.value)}
                placeholder="Filter lagu/video..."
                className="h-9 px-3 rounded-lg bg-[#0f0f12] border border-[#27272f] text-xs text-white focus:outline-none focus:border-[#ef4444]"
              />
            </div>

            <div className="max-h-64 overflow-y-auto emyu-scroll flex flex-col gap-1">
              {pickerItems.map((it) => {
                const checked = selectedAlbum.itemIds.includes(it.id);
                return (
                  <label
                    key={it.id}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-[#1f1f26] cursor-pointer text-xs text-[#e4e4e7]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleTrackInAlbum(selectedAlbum.id, it.id)}
                      className="w-4 h-4 accent-[#ef4444]"
                    />
                    <span className="truncate flex-1 font-medium">{it.title}</span>
                    <span className="text-[#a1a1aa] shrink-0">
                      {it.isOfflineStored ? 'Offline Lokal' : it.channel}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Tracklist */}
        {albumTracks.length === 0 ? (
          <div className="py-12 text-center rounded-2xl bg-[#16161b] border border-[#232329] text-sm text-[#a1a1aa]">
            Album ini belum memiliki lagu. Klik &ldquo;Kelola Trek&rdquo; untuk menambahkan lagu dari penyimpanan lokal atau YouTube.
          </div>
        ) : (
          <div className="rounded-2xl bg-[#16161b] border border-[#232329] divide-y divide-[#202026] overflow-hidden">
            {albumTracks.map((track, idx) => {
              const isCurrent = activeItemId === track.id;
              return (
                <div
                  key={track.id}
                  className={`p-3 sm:px-5 flex items-center justify-between gap-3 transition-colors ${
                    isCurrent ? 'bg-[#202028]' : 'hover:bg-[#1b1b22]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onPlayTrack(track, 'audio', false)}
                    className="flex items-center gap-3.5 min-w-0 flex-1 text-left"
                  >
                    <span className="w-6 text-xs font-mono-num text-[#71717a] text-center shrink-0">
                      {isCurrent && isPlaying ? '▶' : idx + 1}
                    </span>
                    <img
                      src={getThumbnailDataUrl(track)}
                      alt={track.title}
                      referrerPolicy="no-referrer"
                      className="w-12 h-10 rounded-lg object-cover shrink-0 bg-[#232329]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[#f4f4f6] truncate">
                        {track.title}
                      </div>
                      <div className="text-xs text-[#a1a1aa] truncate">
                        {track.channel}
                        <span aria-hidden="true"> · </span>
                        <span>{track.isOfflineStored ? 'Offline Lokal' : 'Streaming'}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono-num">{formatDuration(track.durationSec)}</span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {!track.isAudioOnlySource && (
                      <button
                        type="button"
                        onClick={() => onPlayTrack(track, 'video', true)}
                        className="hidden sm:inline-flex min-h-[38px] px-3 rounded-lg bg-[#232329] hover:bg-[#2d2d35] text-xs font-medium text-[#d4d4d8] items-center whitespace-nowrap"
                      >
                        Video
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onAddToQueue(track)}
                      aria-label="Tambah ke antrean"
                      title="Tambah ke antrean"
                      className="min-w-[38px] min-h-[38px] rounded-lg hover:bg-[#232329] text-[#a1a1aa] hover:text-white flex items-center justify-center"
                    >
                      <ListPlus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleTrackInAlbum(selectedAlbum.id, track.id)}
                      aria-label="Keluarkan dari album"
                      title="Keluarkan dari album"
                      className="min-w-[38px] min-h-[38px] rounded-lg hover:bg-[#232329] text-[#a1a1aa] hover:text-[#f87171] flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <div className="p-5 rounded-2xl bg-[#16161b] border border-[#232329] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-lg sm:text-xl text-white">
            Album Musik &amp; Koleksi
          </h1>
          <p className="text-xs sm:text-sm text-[#a1a1aa] mt-1">
            Kelompokkan lagu offline dari perangkat maupun video musik ke dalam album untuk diputar berurutan di latar belakang.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="min-h-[42px] px-4 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{showCreateForm ? 'Tutup Form' : 'Buat Album Baru'}</span>
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleSubmitCreate}
          className="p-5 rounded-2xl bg-[#16161b] border border-[#2a2a33] grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <div>
            <label className="block text-xs text-[#a1a1aa] mb-1">Judul Album</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Perjalanan Malam Vol. 1"
              className="w-full h-10 px-3 rounded-xl bg-[#0f0f12] border border-[#27272f] text-sm text-white focus:outline-none focus:border-[#ef4444]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#a1a1aa] mb-1">Artis / Kreator</label>
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="Contoh: Koleksi Pribadi"
              className="w-full h-10 px-3 rounded-xl bg-[#0f0f12] border border-[#27272f] text-sm text-white focus:outline-none focus:border-[#ef4444]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#a1a1aa] mb-1">Tahun</label>
            <input
              type="text"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#0f0f12] border border-[#27272f] text-sm text-white focus:outline-none focus:border-[#ef4444]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#a1a1aa] mb-1">Deskripsi Singkat</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Kumpulan lagu santai untuk diputar offline"
              className="w-full h-10 px-3 rounded-xl bg-[#0f0f12] border border-[#27272f] text-sm text-white focus:outline-none focus:border-[#ef4444]"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="min-h-[40px] px-4 rounded-xl bg-[#232329] text-xs font-medium text-[#d4d4d8]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-5 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] text-xs font-medium text-white"
            >
              Simpan Album
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {albums.map((album) => {
          const tracks = album.itemIds
            .map((id) => itemsById.get(id))
            .filter((x): x is MediaItem => Boolean(x));

          return (
            <div
              key={album.id}
              className="group p-3 rounded-2xl bg-[#16161b] border border-[#232329] hover:bg-[#1c1c23] transition-colors flex flex-col gap-3"
            >
              <div className="relative">
                <button
                  type="button"
                  onClick={() => onSelectAlbum(album.id)}
                  className="block w-full text-left"
                >
                  <AlbumCover album={album} tracks={tracks} />
                </button>
                <button
                  type="button"
                  onClick={() => onPlayAlbum(album, false)}
                  title={`Putar album ${album.title}`}
                  aria-label={`Putar album ${album.title}`}
                  className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[#ef4444] hover:bg-[#dc2626] text-white shadow-lg flex items-center justify-center transition-transform group-hover:scale-105"
                >
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => onSelectAlbum(album.id)}
                className="text-left min-w-0"
              >
                <div className="font-display font-bold text-sm text-white truncate">
                  {album.title}
                </div>
                <div className="mt-0.5 text-xs text-[#a1a1aa] truncate">
                  {album.artist} · {tracks.length} trek
                </div>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
