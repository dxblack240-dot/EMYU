import React from 'react';
import { Bookmark, Headphones, ListPlus, Play } from 'lucide-react';
import { formatDuration } from '../data/catalog';
import { getThumbnailDataUrl } from '../media/proceduralMedia';
import type { MediaItem, PlaybackMode } from '../types/media';

interface MediaCardProps {
  item: MediaItem;
  isActive: boolean;
  isSaved: boolean;
  onPlay: (item: MediaItem, mode: PlaybackMode) => void;
  onToggleSave: (itemId: string) => void;
  onAddToQueue: (item: MediaItem) => void;
}

export const MediaCard: React.FC<MediaCardProps> = ({
  item,
  isActive,
  isSaved,
  onPlay,
  onToggleSave,
  onAddToQueue,
}) => {
  const [avatarFailed, setAvatarFailed] = React.useState(false);
  const thumbUrl = getThumbnailDataUrl(item);

  return (
    <article className="group flex flex-col gap-2.5">
      {/* 16:9 Thumbnail Stage */}
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-[#18181c] border border-[#232329]">
        <button
          type="button"
          onClick={() => onPlay(item, item.isAudioOnlySource ? 'audio' : 'video')}
          className="block w-full h-full text-left focus-visible:outline-2 focus-visible:outline-[#ef4444]"
          aria-label={`Putar ${item.title}`}
        >
          {thumbUrl ? (
            <img
              src={thumbUrl}
              alt={item.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-[#18181c] text-[#a1a1aa] text-sm font-medium">
              {item.channel}
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-80" />
          <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/85 text-[#f4f4f6] text-xs font-mono-num font-medium">
            {formatDuration(item.durationSec)}
          </div>
          {isActive && (
            <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#ef4444] text-white text-xs font-medium">
              Sedang Diputar
            </div>
          )}
        </button>

        {/* Quick Background Audio Trigger on Hover/Tap */}
        <button
          type="button"
          onClick={() => onPlay(item, 'audio')}
          title="Putar di latar belakang (Mode Musik)"
          className="absolute bottom-2 left-2 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-black/80 hover:bg-[#ef4444] text-[#f4f4f6] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <Headphones className="w-3.5 h-3.5" />
          <span>Mode Musik</span>
        </button>
      </div>

      {/* Metadata Row */}
      <div className="flex items-start gap-3 px-0.5">
        {item.channelAvatarUrl && !avatarFailed ? (
          <img
            src={item.channelAvatarUrl}
            alt={item.channel}
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="w-9 h-9 rounded-full object-cover bg-[#232329] shrink-0 mt-0.5"
          />
        ) : (
          <div className="w-9 h-9 rounded-full bg-[#232329] text-[#f4f4f6] font-display font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
            {item.channelInitials}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onPlay(item, 'video')}
            className="text-left w-full"
          >
            <h3 className="font-display font-semibold text-sm text-[#f4f4f6] leading-snug line-clamp-2 group-hover:text-white">
              {item.title}
            </h3>
          </button>

          <div className="mt-1 flex items-center flex-wrap gap-x-1.5 text-xs text-[#a1a1aa]">
            <span className="text-[#d4d4d8]">{item.channel}</span>
            <span aria-hidden="true">·</span>
            <span>{item.viewsLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{item.publishedLabel}</span>
          </div>
        </div>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onAddToQueue(item)}
            title="Tambah ke antrean putar"
            aria-label="Tambah ke antrean"
            className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-[#232329] text-[#a1a1aa] hover:text-[#f4f4f6] flex items-center justify-center transition-colors"
          >
            <ListPlus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onToggleSave(item.id)}
            title={isSaved ? 'Hapus dari tersimpan' : 'Simpan ke koleksi'}
            aria-label={isSaved ? 'Hapus dari tersimpan' : 'Simpan ke koleksi'}
            className={`min-w-[40px] min-h-[40px] rounded-lg hover:bg-[#232329] flex items-center justify-center transition-colors ${
              isSaved ? 'text-[#ef4444]' : 'text-[#a1a1aa] hover:text-[#f4f4f6]'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onPlay(item, 'video')}
            title="Putar video"
            aria-label="Putar video"
            className="sr-only"
          >
            <Play className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
};
