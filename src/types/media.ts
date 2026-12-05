export type CategoryId =
  | 'semua'
  | 'musik'
  | 'lofi'
  | 'akustik'
  | 'alam'
  | 'podcast';

export type NavSection =
  | 'beranda'
  | 'musik'
  | 'album'
  | 'offline'
  | 'playlist'
  | 'tersimpan'
  | 'riwayat';

export type PlaybackMode = 'video' | 'audio';

export type RepeatMode = 'off' | 'all' | 'one';

export type VisualStyleId =
  | 'sunset_waves'
  | 'rain_loft'
  | 'spectrum_bars'
  | 'ocean_drift'
  | 'acoustic_strings'
  | 'mountain_dawn'
  | 'night_drive'
  | 'podcast_studio';

export interface MediaItem {
  id: string;
  title: string;
  channel: string;
  channelInitials: string;
  channelAvatarUrl?: string;
  thumbnailUrl?: string;
  category: Exclude<CategoryId, 'semua'>;
  viewsLabel: string;
  publishedLabel: string;
  durationSec: number;
  description: string;
  sourceType: 'youtube' | 'synth' | 'external';
  youtubeId?: string;
  playableInEmbed?: boolean;
  externalUrl?: string;
  isAudioOnlySource?: boolean;
  isOfflineStored?: boolean;
  albumName?: string;
  fileSizeBytes?: number;
  visualStyle?: VisualStyleId;
  palette?: [string, string, string];
  bpm?: number;
  rootMidi?: number;
  chordProgression?: number[][];
  ambientRain?: boolean;
}

export interface CustomPlaylist {
  id: string;
  name: string;
  itemIds: string[];
}

export interface AlbumItem {
  id: string;
  title: string;
  artist: string;
  year: string;
  description: string;
  accentColor: string;
  itemIds: string[];
  isSystem?: boolean;
}
