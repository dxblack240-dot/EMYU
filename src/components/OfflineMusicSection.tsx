import React, { useMemo, useState } from 'react';
import {
  Disc3,
  FolderOpen,
  HardDrive,
  Headphones,
  ListPlus,
  Music2,
  Play,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import { formatDuration } from '../data/catalog';
import { formatBytes } from '../media/localMusicStore';
import type { MediaItem, PlaybackMode } from '../types/media';

interface OfflineMusicSectionProps {
  tracks: MediaItem[];
  activeItemId: string | null;
  isPlaying: boolean;
  isImporting: boolean;
  onImportFiles: (files: File[], albumName: string) => void;
  onPlayTrack: (item: MediaItem, mode: PlaybackMode, openFull: boolean) => void;
  onPlayAllOffline: (shufflePlay: boolean) => void;
  onAddToQueue: (item: MediaItem) => void;
  onDeleteTrack: (id: string) => void;
  onClearAll: () => void;
}

export const OfflineMusicSection: React.FC<OfflineMusicSectionProps> = ({
  tracks,
  activeItemId,
  isPlaying,
  isImporting,
  onImportFiles,
  onPlayTrack,
  onPlayAllOffline,
  onAddToQueue,
  onDeleteTrack,
  onClearAll,
}) => {
  const [albumInput, setAlbumInput] = useState('');
  const [filterText, setFilterText] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const totalBytes = useMemo(
    () => tracks.reduce((sum, t) => sum + (t.fileSizeBytes || 0), 0),
    [tracks]
  );

  const filteredTracks = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.channel.toLowerCase().includes(q) ||
        (t.albumName && t.albumName.toLowerCase().includes(q))
    );
  }, [tracks, filterText]);

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    onImportFiles(Array.from(fileList), albumInput.trim());
    setAlbumInput('');
  };

  const folderAttrs = {
    webkitdirectory: '',
    directory: '',
  } as React.InputHTMLAttributes<HTMLInputElement>;

  return (
    <section className="flex flex-col gap-5">
      {/* Offline Header */}
      <div className="p-5 rounded-2xl bg-[#16161b] border border-[#232329] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#ef4444]/15 text-[#ef4444] flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display font-bold text-lg sm:text-xl text-white">
              Musik Offline dari Penyimpanan Lokal
            </h1>
            <p className="text-xs sm:text-sm text-[#a1a1aa] mt-1">
              Simpan file MP3, M4A, WAV, OGG, atau MP4 langsung ke memori browser perangkat agar tetap bisa diputar kapan saja tanpa internet.
            </p>
            <div className="mt-1.5 text-xs text-[#d4d4d8] font-mono-num">
              {tracks.length} trek tersimpan · {formatBytes(totalBytes)} di penyimpanan lokal
            </div>
          </div>
        </div>

        {tracks.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onPlayAllOffline(false)}
              className="min-h-[42px] px-4 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Putar Semua</span>
            </button>
            <button
              type="button"
              onClick={() => onPlayAllOffline(true)}
              className="min-h-[42px] px-4 rounded-xl bg-[#232329] hover:bg-[#2d2d35] text-[#f4f4f6] text-xs sm:text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Shuffle className="w-4 h-4" />
              <span>Acak</span>
            </button>
            <button
              type="button"
              onClick={onClearAll}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#18181c] hover:bg-[#2b1a1d] text-xs font-medium text-[#fca5a5] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              <span>Kosongkan</span>
            </button>
          </div>
        )}
      </div>

      {/* Multi-file / Folder Importer Card */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFilesSelected(e.dataTransfer.files);
        }}
        className={`p-5 rounded-2xl border border-dashed transition-colors flex flex-col gap-4 ${
          isDragging
            ? 'bg-[#ef4444]/10 border-[#ef4444]'
            : 'bg-[#141418] border-[#343440]'
        }`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label className="block text-xs text-[#a1a1aa] mb-1">
              Nama Album (opsional — otomatis buat album dari file yang dipilih)
            </label>
            <div className="relative flex items-center">
              <Disc3 className="w-4 h-4 text-[#a1a1aa] absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={albumInput}
                onChange={(e) => setAlbumInput(e.target.value)}
                placeholder="Contoh: Lagu Favorit Offline"
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#0f0f12] border border-[#27272f] text-sm text-white focus:outline-none focus:border-[#ef4444]"
              />
            </div>
          </div>

          <div className="sm:col-span-7 flex flex-wrap items-center gap-2.5">
            <label className="min-h-[42px] px-4 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
              <Upload className="w-4 h-4" />
              <span>{isImporting ? 'Menyimpan...' : 'Pilih File Musik / Video'}</span>
              <input
                type="file"
                multiple
                accept="audio/*,video/*,.mp3,.m4a,.wav,.ogg,.aac,.flac,.mp4,.webm"
                onChange={(e) => {
                  handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
                className="sr-only"
              />
            </label>

            <label className="min-h-[42px] px-4 rounded-xl bg-[#232329] hover:bg-[#2d2d35] text-[#f4f4f6] text-xs sm:text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
              <FolderOpen className="w-4 h-4" />
              <span>Pilih Folder Musik</span>
              <input
                type="file"
                multiple
                {...folderAttrs}
                onChange={(e) => {
                  handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
                className="sr-only"
              />
            </label>
          </div>
        </div>
        <p className="text-xs text-[#a1a1aa]">
          Tips: Anda dapat menarik &amp; menjatuhkan banyak file sekaligus ke kotak ini. File tersimpan permanen di perangkat (IndexedDB) dan tetap bisa diputar meski Wi-Fi / data seluler dimatikan.
        </p>
      </div>

      {/* Offline Track List */}
      {tracks.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display font-bold text-sm sm:text-base text-white">
              Daftar Musik Tersimpan ({filteredTracks.length})
            </h2>
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Cari lagu offline..."
              className="h-9 w-48 sm:w-64 px-3 rounded-xl bg-[#16161b] border border-[#27272f] text-xs text-white focus:outline-none focus:border-[#ef4444]"
            />
          </div>

          <div className="rounded-2xl bg-[#16161b] border border-[#232329] divide-y divide-[#202026] overflow-hidden">
            {filteredTracks.map((track, idx) => {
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
                    <div className="w-11 h-11 rounded-xl bg-[#232329] text-[#ef4444] flex items-center justify-center shrink-0">
                      <Music2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[#f4f4f6] truncate">
                        {track.title}
                      </div>
                      <div className="text-xs text-[#a1a1aa] truncate">
                        <span>{track.channel}</span>
                        {track.albumName && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-[#d4d4d8]">{track.albumName}</span>
                          </>
                        )}
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono-num">{formatDuration(track.durationSec)}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{track.viewsLabel}</span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPlayTrack(track, 'audio', false)}
                      title="Putar di latar belakang"
                      className="min-h-[38px] px-3 rounded-lg bg-[#232329] hover:bg-[#ef4444] text-xs font-medium text-[#f4f4f6] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Putar</span>
                    </button>
                    {!track.isAudioOnlySource && (
                      <button
                        type="button"
                        onClick={() => onPlayTrack(track, 'video', true)}
                        className="hidden md:inline-flex min-h-[38px] px-3 rounded-lg bg-[#232329] hover:bg-[#2d2d35] text-xs font-medium text-[#d4d4d8] items-center whitespace-nowrap"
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
                      onClick={() => onDeleteTrack(track.id)}
                      aria-label={`Hapus ${track.title}`}
                      title="Hapus dari perangkat"
                      className="min-w-[38px] min-h-[38px] rounded-lg hover:bg-[#232329] text-[#a1a1aa] hover:text-[#f87171] flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
