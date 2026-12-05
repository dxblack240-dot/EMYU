import React from 'react';
import {
  Bookmark,
  ChevronDown,
  Clock,
  ExternalLink,
  Headphones,
  ListPlus,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatDuration } from '../data/catalog';
import { getThumbnailDataUrl } from '../media/proceduralMedia';
import type { MediaItem, PlaybackMode, RepeatMode } from '../types/media';

interface WatchPlayerProps {
  item: MediaItem;
  upNext: MediaItem[];
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackMode: PlaybackMode;
  repeatMode: RepeatMode;
  shuffle: boolean;
  playbackRate: number;
  volume: number;
  muted: boolean;
  sleepMinutesLeft: number | null;
  isSaved: boolean;
  pipSupported: boolean;
  ytEmbedError: string | null;
  ytHostRef: React.RefObject<HTMLDivElement | null>;
  videoHostRef: React.RefObject<HTMLDivElement | null>;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onSetPlaybackMode: (mode: PlaybackMode) => void;
  onCycleRepeat: () => void;
  onToggleShuffle: () => void;
  onChangeRate: (rate: number) => void;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onSetSleepTimer: (mins: number | null) => void;
  onRequestPip: () => void;
  onToggleSave: (id: string) => void;
  onAddToQueue: (item: MediaItem) => void;
  onMinimize: () => void;
  onSelectUpNext: (item: MediaItem) => void;
}

export const WatchPlayer: React.FC<WatchPlayerProps> = ({
  item,
  upNext,
  isPlaying,
  currentTime,
  duration,
  playbackMode,
  repeatMode,
  shuffle,
  playbackRate,
  volume,
  muted,
  sleepMinutesLeft,
  isSaved,
  pipSupported,
  ytEmbedError,
  ytHostRef,
  videoHostRef,
  onTogglePlay,
  onSeek,
  onPrev,
  onNext,
  onSetPlaybackMode,
  onCycleRepeat,
  onToggleShuffle,
  onChangeRate,
  onChangeVolume,
  onToggleMute,
  onSetSleepTimer,
  onRequestPip,
  onToggleSave,
  onAddToQueue,
  onMinimize,
  onSelectUpNext,
}) => {
  const thumbUrl = getThumbnailDataUrl(item);
  const effectiveDuration = duration || item.durationSec || 1;
  const isYouTube = item.sourceType === 'youtube';
  const youtubeWatchUrl =
    isYouTube && item.youtubeId && /^[A-Za-z0-9_-]{11}$/.test(item.youtubeId)
      ? `https://www.youtube.com/watch?v=${item.youtubeId}`
      : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Main Stage & Controls */}
      <div className="lg:col-span-8 flex flex-col gap-4">
        {/* Player Viewport */}
        <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-[#09090b] border border-[#232329]">
          {/* Persistent YouTube + HTML5 media hosts: never use display:none when audio mode is active so playback keeps running */}
          <div
            className={
              playbackMode === 'audio'
                ? 'fixed bottom-1 right-1 w-2 h-2 opacity-[0.01] pointer-events-none -z-10 overflow-hidden'
                : 'w-full h-full'
            }
          >
            <div
              ref={ytHostRef}
              className={
                isYouTube
                  ? 'w-full h-full'
                  : 'fixed bottom-1 right-1 w-2 h-2 opacity-[0.01] pointer-events-none -z-10 overflow-hidden'
              }
            />
            <div
              ref={videoHostRef}
              className={!isYouTube ? 'w-full h-full' : 'hidden'}
            />
          </div>

          {/* YouTube Embed Restriction Notice if owner disabled embedding */}
          {isYouTube && ytEmbedError && playbackMode === 'video' && (
            <div className="absolute inset-0 z-20 bg-[#121216]/95 flex flex-col items-center justify-center p-6 text-center gap-3">
              <p className="text-sm font-medium text-white max-w-md">{ytEmbedError}</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onNext}
                  className="min-h-[40px] px-4 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs font-medium"
                >
                  Putar Video Berikutnya
                </button>
                {youtubeWatchUrl && (
                  <a
                    href={youtubeWatchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-4 rounded-xl bg-[#232329] hover:bg-[#2d2d35] text-white text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <span>Buka di YouTube</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Audio / Background Music View */}
          {playbackMode === 'audio' && (
            <div className="w-full h-full relative flex flex-col items-center justify-center p-6 text-center bg-[#121216]">
              {thumbUrl && (
                <img
                  src={thumbUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-25 blur-xl scale-105"
                />
              )}
              <div className="relative z-10 flex flex-col items-center gap-3 max-w-md">
                {thumbUrl && (
                  <img
                    src={thumbUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-40 h-24 sm:w-48 sm:h-28 rounded-xl object-cover shadow-2xl border border-white/10"
                  />
                )}
                <div>
                  <div className="text-xs font-medium text-[#ef4444]">
                    Mode Audio Latar Belakang Aktif
                  </div>
                  <h2 className="mt-1 font-display font-bold text-base sm:text-lg text-white line-clamp-1">
                    {item.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#d4d4d8]">{item.channel}</p>
                </div>
              </div>
            </div>
          )}

          {/* Top Floating Minimize & Mode Switch */}
          <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
            <button
              type="button"
              onClick={onMinimize}
              title="Perkecil ke Mini-Player (putar sambil jelajah)"
              className="pointer-events-auto min-h-[40px] px-3 rounded-lg bg-black/75 hover:bg-black/90 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ChevronDown className="w-4 h-4" />
              <span>Mini-Player</span>
            </button>

            <div className="pointer-events-auto flex items-center gap-1.5">
              <div className="flex items-center p-1 rounded-lg bg-black/75 border border-white/10">
                <button
                  type="button"
                  onClick={() => onSetPlaybackMode('video')}
                  className={`min-h-[34px] px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    playbackMode === 'video'
                      ? 'bg-[#ef4444] text-white'
                      : 'text-[#d4d4d8] hover:text-white'
                  }`}
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSetPlaybackMode('audio')}
                  className={`min-h-[34px] px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    playbackMode === 'audio'
                      ? 'bg-[#ef4444] text-white'
                      : 'text-[#d4d4d8] hover:text-white'
                  }`}
                >
                  <Headphones className="w-3.5 h-3.5" />
                  <span>Musik Latar</span>
                </button>
              </div>

              {pipSupported && !isYouTube && playbackMode === 'video' && (
                <button
                  type="button"
                  onClick={onRequestPip}
                  title="Jendela Mengambang (Picture-in-Picture)"
                  className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg bg-black/75 hover:bg-black/90 text-white inline-flex items-center justify-center"
                >
                  <PictureInPicture2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Custom Seekbar & Transport Controls */}
        <div className="p-4 rounded-2xl bg-[#18181c] border border-[#232329] flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono-num text-[#d4d4d8] w-12">
              {formatDuration(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={effectiveDuration}
              step={1}
              value={Math.min(currentTime, effectiveDuration)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Posisi putar"
              className="flex-1 h-2 accent-[#ef4444] cursor-pointer"
            />
            <span className="text-xs font-mono-num text-[#a1a1aa] w-12 text-right">
              {formatDuration(effectiveDuration)}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Primary Transport */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleShuffle}
                title="Putar Acak"
                aria-label="Putar Acak"
                className={`min-w-[42px] min-h-[42px] rounded-lg flex items-center justify-center transition-colors ${
                  shuffle ? 'bg-[#27272f] text-[#ef4444]' : 'hover:bg-[#232329] text-[#a1a1aa]'
                }`}
              >
                <Shuffle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onPrev}
                aria-label="Sebelumnya"
                className="min-w-[42px] min-h-[42px] rounded-lg hover:bg-[#232329] text-[#f4f4f6] flex items-center justify-center"
              >
                <SkipBack className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Jeda' : 'Putar'}
                className="min-w-[48px] min-h-[48px] rounded-full bg-[#ef4444] hover:bg-[#dc2626] text-white flex items-center justify-center shadow-lg"
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={onNext}
                aria-label="Berikutnya"
                className="min-w-[42px] min-h-[42px] rounded-lg hover:bg-[#232329] text-[#f4f4f6] flex items-center justify-center"
              >
                <SkipForward className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={onCycleRepeat}
                title={`Ulangi: ${repeatMode}`}
                aria-label="Mode Ulangi"
                className={`min-w-[42px] min-h-[42px] rounded-lg flex items-center justify-center transition-colors ${
                  repeatMode !== 'off'
                    ? 'bg-[#27272f] text-[#ef4444]'
                    : 'hover:bg-[#232329] text-[#a1a1aa]'
                }`}
              >
                {repeatMode === 'one' ? (
                  <Repeat1 className="w-4 h-4" />
                ) : (
                  <Repeat className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Volume, Speed & Sleep Timer */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={muted ? 'Nyalakan suara' : 'Bisukan'}
                  className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-[#232329] text-[#d4d4d8] flex items-center justify-center"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  aria-label="Volume"
                  className="w-20 h-1.5 accent-[#ef4444] cursor-pointer"
                />
              </div>

              <select
                value={playbackRate}
                onChange={(e) => onChangeRate(Number(e.target.value))}
                aria-label="Kecepatan putar"
                className="h-10 px-2.5 rounded-lg bg-[#232329] text-xs font-mono-num text-[#f4f4f6] border border-[#2f2f38] focus:outline-none"
              >
                <option value={0.75}>0.75x</option>
                <option value={1}>1.0x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
                <option value={2}>2.0x</option>
              </select>

              <select
                value={sleepMinutesLeft === null ? '' : String(Math.ceil(sleepMinutesLeft))}
                onChange={(e) =>
                  onSetSleepTimer(e.target.value ? Number(e.target.value) : null)
                }
                aria-label="Pengatur waktu tidur"
                className="h-10 px-2.5 rounded-lg bg-[#232329] text-xs text-[#f4f4f6] border border-[#2f2f38] focus:outline-none"
              >
                <option value="">Timer Tidur: Off</option>
                <option value="10">10 Menit</option>
                <option value="20">20 Menit</option>
                <option value="30">30 Menit</option>
                <option value="60">60 Menit</option>
              </select>
            </div>
          </div>
        </div>

        {/* Video Details & Actions */}
        <div className="flex flex-col gap-3">
          <h1 className="font-display font-bold text-lg sm:text-xl text-[#f4f4f6] leading-snug">
            {item.title}
          </h1>

          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#232329]">
            <div className="flex items-center gap-3">
              {item.channelAvatarUrl ? (
                <img
                  src={item.channelAvatarUrl}
                  alt={item.channel}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover bg-[#232329]"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#232329] text-[#f4f4f6] font-display font-bold text-sm flex items-center justify-center">
                  {item.channelInitials}
                </div>
              )}
              <div>
                <div className="text-sm font-semibold text-[#f4f4f6]">{item.channel}</div>
                <div className="text-xs text-[#a1a1aa]">
                  {item.viewsLabel} · {item.publishedLabel}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleSave(item.id)}
                className={`min-h-[42px] px-4 rounded-lg text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                  isSaved
                    ? 'bg-[#ef4444] text-white'
                    : 'bg-[#232329] hover:bg-[#2d2d35] text-[#f4f4f6]'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                <span>{isSaved ? 'Tersimpan' : 'Simpan'}</span>
              </button>

              <button
                type="button"
                onClick={() => onAddToQueue(item)}
                className="min-h-[42px] px-4 rounded-lg bg-[#232329] hover:bg-[#2d2d35] text-[#f4f4f6] text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                <ListPlus className="w-4 h-4" />
                <span>Antrekan</span>
              </button>

              {youtubeWatchUrl && (
                <a
                  href={youtubeWatchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 rounded-lg bg-[#232329] hover:bg-[#2d2d35] text-[#f4f4f6] text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>YouTube</span>
                </a>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#18181c] border border-[#232329] text-sm text-[#d4d4d8] leading-relaxed whitespace-pre-line">
            <p>{item.description}</p>
            {sleepMinutesLeft !== null && (
              <p className="mt-2 text-xs text-[#fca5a5] inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Pemutar otomatis berhenti dalam {Math.ceil(sleepMinutesLeft)} menit.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Up Next Queue */}
      <aside className="lg:col-span-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-sm text-[#f4f4f6]">
            Putar Berikutnya
          </h2>
          <span className="text-xs text-[#a1a1aa] font-mono-num">
            {upNext.length} item
          </span>
        </div>

        <div className="flex flex-col gap-2.5">
          {upNext.map((nextItem) => {
            const nextThumb = getThumbnailDataUrl(nextItem);
            return (
              <div
                key={nextItem.id}
                className="flex gap-3 p-2 rounded-xl hover:bg-[#18181c] transition-colors group"
              >
                <button
                  type="button"
                  onClick={() => onSelectUpNext(nextItem)}
                  className="relative w-36 aspect-video rounded-lg overflow-hidden bg-[#18181c] shrink-0"
                >
                  <img
                    src={nextThumb}
                    alt={nextItem.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/85 text-[10px] font-mono-num text-white">
                    {formatDuration(nextItem.durationSec)}
                  </span>
                </button>

                <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
                  <button
                    type="button"
                    onClick={() => onSelectUpNext(nextItem)}
                    className="text-left"
                  >
                    <h3 className="text-xs sm:text-sm font-medium text-[#f4f4f6] line-clamp-2 group-hover:text-white leading-snug">
                      {nextItem.title}
                    </h3>
                    <div className="mt-1 text-xs text-[#a1a1aa] truncate">
                      {nextItem.channel} · {nextItem.viewsLabel}
                    </div>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
};
