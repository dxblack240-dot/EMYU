import React from 'react';
import {
  Headphones,
  Maximize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Video,
  X,
} from 'lucide-react';
import { formatDuration } from '../data/catalog';
import { getThumbnailDataUrl } from '../media/proceduralMedia';
import type { MediaItem, PlaybackMode } from '../types/media';

interface MiniPlayerBarProps {
  item: MediaItem;
  isPlaying: boolean;
  currentTime: number;
  playbackMode: PlaybackMode;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleMode: () => void;
  onExpand: () => void;
  onClose: () => void;
}

export const MiniPlayerBar: React.FC<MiniPlayerBarProps> = ({
  item,
  isPlaying,
  currentTime,
  playbackMode,
  onTogglePlay,
  onPrev,
  onNext,
  onToggleMode,
  onExpand,
  onClose,
}) => {
  const thumbUrl = getThumbnailDataUrl(item);
  const progressPct = item.durationSec > 0
    ? Math.min(100, Math.max(0, (currentTime / item.durationSec) * 100))
    : 0;

  return (
    <div className="fixed bottom-16 lg:bottom-0 left-0 lg:left-56 right-0 z-40 bg-[#18181c]/95 backdrop-blur-md border-t border-[#27272f] shadow-2xl">
      {/* Slim progress hairline */}
      <div className="h-0.5 w-full bg-[#27272f]">
        <div
          className="h-full bg-[#ef4444] transition-all duration-150"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="px-3 sm:px-5 h-16 flex items-center justify-between gap-3">
        {/* Track Info (click to expand full player) */}
        <button
          type="button"
          onClick={onExpand}
          className="flex items-center gap-3 min-w-0 flex-1 text-left group"
        >
          <img
            src={thumbUrl}
            alt={item.title}
            referrerPolicy="no-referrer"
            className="w-12 h-9 sm:w-14 sm:h-10 rounded-md object-cover shrink-0 bg-[#232329]"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-semibold text-[#f4f4f6] truncate group-hover:text-white">
              {item.title}
            </div>
            <div className="text-[11px] sm:text-xs text-[#a1a1aa] truncate">
              <span>{item.channel}</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono-num">
                {formatDuration(currentTime)} / {formatDuration(item.durationSec)}
              </span>
              <span aria-hidden="true"> · </span>
              <span>{playbackMode === 'audio' ? 'Audio Latar' : 'Video'}</span>
            </div>
          </div>
        </button>

        {/* Playback Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleMode}
            title={playbackMode === 'audio' ? 'Beralih ke Mode Video' : 'Beralih ke Mode Musik Latar'}
            className="hidden sm:inline-flex min-h-[40px] px-3 rounded-lg bg-[#232329] hover:bg-[#2d2d35] text-xs font-medium text-[#e4e4e7] items-center gap-1.5 whitespace-nowrap"
          >
            {playbackMode === 'audio' ? (
              <>
                <Video className="w-3.5 h-3.5" />
                Video
              </>
            ) : (
              <>
                <Headphones className="w-3.5 h-3.5" />
                Latar Belakang
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Sebelumnya"
            className="min-w-[42px] min-h-[42px] rounded-lg hover:bg-[#232329] text-[#d4d4d8] flex items-center justify-center"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Jeda' : 'Putar'}
            className="min-w-[44px] min-h-[44px] rounded-full bg-[#ef4444] hover:bg-[#dc2626] text-white flex items-center justify-center"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Berikutnya"
            className="min-w-[42px] min-h-[42px] rounded-lg hover:bg-[#232329] text-[#d4d4d8] flex items-center justify-center"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onExpand}
            title="Perbesar Pemutar"
            aria-label="Perbesar Pemutar"
            className="hidden md:flex min-w-[40px] min-h-[40px] rounded-lg hover:bg-[#232329] text-[#a1a1aa] hover:text-white items-center justify-center"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            title="Tutup Pemutar"
            aria-label="Tutup Pemutar"
            className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-[#232329] text-[#a1a1aa] hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
