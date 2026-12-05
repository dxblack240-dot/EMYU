import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Clock,
  Disc3,
  HardDrive,
  Headphones,
  History,
  Home,
  Library,
  ListMusic,
  Loader2,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AlbumSection } from './components/AlbumSection';
import { ImportMediaModal } from './components/ImportMediaModal';
import { MediaCard } from './components/MediaCard';
import { MiniPlayerBar } from './components/MiniPlayerBar';
import { OfflineMusicSection } from './components/OfflineMusicSection';
import { WatchPlayer } from './components/WatchPlayer';
import { CATEGORIES, MEDIA_CATALOG, formatDuration } from './data/catalog';
import {
  clearAllOfflineTracks,
  deleteOfflineTrack,
  loadAllOfflineTracks,
  saveFilesToOfflineStore,
} from './media/localMusicStore';
import { ProceduralPlayerEngine, getThumbnailDataUrl } from './media/proceduralMedia';
import { YouTubePlayerController } from './media/youtubePlayer';
import type {
  AlbumItem,
  CategoryId,
  CustomPlaylist,
  MediaItem,
  NavSection,
  PlaybackMode,
  RepeatMode,
} from './types/media';

const STORAGE_KEY = 'emyu_youtube_library_v1';

interface PersistedState {
  savedIds: string[];
  historyIds: string[];
  playlists: CustomPlaylist[];
  albums: AlbumItem[];
  knownItems: Record<string, MediaItem>;
}

const DEFAULT_PLAYLISTS: CustomPlaylist[] = [
  {
    id: 'pl_favorit_youtube',
    name: 'Musik Latar Favorit',
    itemIds: ['emu_senja_jakarta', 'emu_lofi_hujan'],
  },
];

const DEFAULT_ALBUMS: AlbumItem[] = [
  {
    id: 'alb_nusantara_chill',
    title: 'Nusantara Lofi & Synth',
    artist: 'EMYU Kurasi',
    year: '2026',
    description:
      'Album musik instrumental lofi dan synth bernuansa senja, cocok diputar offline di latar belakang.',
    accentColor: '#ef4444',
    itemIds: ['emu_senja_jakarta', 'emu_lofi_hujan', 'emu_night_drive', 'emu_lofi_malam'],
    isSystem: true,
  },
  {
    id: 'alb_akustik_alam',
    title: 'Akustik & Suara Alam',
    artist: 'Raka & Alam Indonesia',
    year: '2026',
    description:
      'Petikan gitar akustik hangat berpadu gemericik hujan dan ombak pantai untuk fokus maupun istirahat.',
    accentColor: '#f59e0b',
    itemIds: ['emu_akustik_pagi', 'emu_ombak_bali', 'emu_fajar_gunung', 'emu_gitar_senja'],
    isSystem: true,
  },
];

function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        savedIds: [],
        historyIds: [],
        playlists: DEFAULT_PLAYLISTS,
        albums: DEFAULT_ALBUMS,
        knownItems: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds : [],
      historyIds: Array.isArray(parsed.historyIds) ? parsed.historyIds : [],
      playlists:
        Array.isArray(parsed.playlists) && parsed.playlists.length > 0
          ? parsed.playlists
          : DEFAULT_PLAYLISTS,
      albums:
        Array.isArray(parsed.albums) && parsed.albums.length > 0
          ? parsed.albums
          : DEFAULT_ALBUMS,
      knownItems:
        parsed.knownItems && typeof parsed.knownItems === 'object' ? parsed.knownItems : {},
    };
  } catch {
    return {
      savedIds: [],
      historyIds: [],
      playlists: DEFAULT_PLAYLISTS,
      albums: DEFAULT_ALBUMS,
      knownItems: {},
    };
  }
}

export default function App() {
  const initialData = useMemo(() => loadPersistedState(), []);

  // Navigation & filtering
  const [navSection, setNavSection] = useState<NavSection>('beranda');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [collectionTab, setCollectionTab] = useState<'tersimpan' | 'riwayat'>('tersimpan');
  const [importModalOpen, setImportModalOpen] = useState(false);

  // YouTube & local catalog state
  const [feedItems, setFeedItems] = useState<MediaItem[]>([]);
  const [searchResults, setSearchResults] = useState<MediaItem[] | null>(null);
  const [relatedItems, setRelatedItems] = useState<MediaItem[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);

  // User library, offline local tracks, albums & persistent item dictionary
  const [offlineTracks, setOfflineTracks] = useState<MediaItem[]>([]);
  const [isImportingOffline, setIsImportingOffline] = useState(false);
  const [knownItems, setKnownItems] = useState<Record<string, MediaItem>>(initialData.knownItems);
  const [savedIds, setSavedIds] = useState<string[]>(initialData.savedIds);
  const [historyIds, setHistoryIds] = useState<string[]>(initialData.historyIds);
  const [playlists, setPlaylists] = useState<CustomPlaylist[]>(initialData.playlists);
  const [albums, setAlbums] = useState<AlbumItem[]>(initialData.albums);
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(
    initialData.playlists[0]?.id ?? null
  );
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [addingToPlaylistId, setAddingToPlaylistId] = useState<string | null>(null);

  // Player state
  const [activeItem, setActiveItem] = useState<MediaItem | null>(null);
  const [isWatchOpen, setIsWatchOpen] = useState(false);
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>('video');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [shuffle, setShuffle] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [manualQueue, setManualQueue] = useState<MediaItem[]>([]);
  const [sleepEndAtMs, setSleepEndAtMs] = useState<number | null>(null);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);
  const [ytEmbedError, setYtEmbedError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Persistent engine refs
  const procEngineRef = useRef<ProceduralPlayerEngine | null>(null);
  const ytControllerRef = useRef<YouTubePlayerController | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const videoHostRef = useRef<HTMLDivElement | null>(null);
  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const ytMountedRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  // Latest-state refs for event callbacks & Media Session
  const activeItemRef = useRef<MediaItem | null>(null);
  const isPlayingRef = useRef(false);
  const repeatModeRef = useRef<RepeatMode>('off');
  const handleNextRef = useRef<() => void>(() => {});
  const handlePrevRef = useRef<() => void>(() => {});
  const handleTogglePlayRef = useRef<() => void>(() => {});
  const handleSeekRef = useRef<(sec: number) => void>(() => {});

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2600);
  }, []);

  const cacheKnownItems = useCallback((items: MediaItem[]) => {
    if (items.length === 0) return;
    setKnownItems((prev) => {
      const next = { ...prev };
      for (const item of items) {
        if (!item.externalUrl?.startsWith('blob:')) {
          next[item.id] = item;
        }
      }
      // Cap cache size to keep localStorage fast
      const keys = Object.keys(next);
      if (keys.length > 120) {
        for (const k of keys.slice(0, keys.length - 120)) {
          delete next[k];
        }
      }
      return next;
    });
  }, []);

  // Persist user library, albums & known YouTube metadata
  useEffect(() => {
    try {
      const payload: PersistedState = {
        savedIds,
        historyIds: historyIds.slice(0, 40),
        playlists,
        albums,
        knownItems,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, [savedIds, historyIds, playlists, albums, knownItems]);

  // Load saved local offline tracks from IndexedDB on startup
  useEffect(() => {
    let active = true;
    loadAllOfflineTracks()
      .then((tracks) => {
        if (active) setOfflineTracks(tracks);
      })
      .catch(() => {
        // IndexedDB unavailable or empty
      });
    return () => {
      active = false;
    };
  }, []);

  // Fetch real YouTube feed when category changes
  useEffect(() => {
    let cancelled = false;
    setLoadingFeed(true);
    setFeedError(null);

    fetch(`/api/youtube/feed?category=${encodeURIComponent(selectedCategory)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Gagal memuat video dari YouTube');
        return (await res.json()) as { items?: MediaItem[]; error?: string };
      })
      .then((data) => {
        if (cancelled) return;
        const rawItems = Array.isArray(data.items) ? data.items : [];
        const normalized: MediaItem[] = rawItems.map((it) => ({
          ...it,
          sourceType: 'youtube',
        }));
        if (normalized.length > 0) {
          setFeedItems(normalized);
          cacheKnownItems(normalized);
        } else {
          setFeedItems(MEDIA_CATALOG);
          setFeedError('Menampilkan katalog cadangan karena YouTube tidak mengembalikan hasil.');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setFeedItems(MEDIA_CATALOG);
        setFeedError('Tidak dapat terhubung ke YouTube saat ini — menampilkan katalog lokal.');
      })
      .finally(() => {
        if (!cancelled) setLoadingFeed(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCategory, cacheKnownItems]);

  // Debounced live YouTube search
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults(null);
      setLoadingSearch(false);
      return;
    }

    let cancelled = false;
    setLoadingSearch(true);

    const timer = window.setTimeout(() => {
      fetch(`/api/youtube/search?q=${encodeURIComponent(trimmed)}`)
        .then(async (res) => {
          if (!res.ok) throw new Error('Pencarian gagal');
          return (await res.json()) as { items?: MediaItem[] };
        })
        .then((data) => {
          if (cancelled) return;
          const items: MediaItem[] = (data.items || []).map((it) => ({
            ...it,
            sourceType: 'youtube',
          }));
          setSearchResults(items);
          cacheKnownItems(items);
        })
        .catch(() => {
          if (cancelled) return;
          const q = trimmed.toLowerCase();
          setSearchResults(
            feedItems.filter(
              (it) =>
                it.title.toLowerCase().includes(q) || it.channel.toLowerCase().includes(q)
            )
          );
        })
        .finally(() => {
          if (!cancelled) setLoadingSearch(false);
        });
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, feedItems, cacheKnownItems]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    setIsWatchOpen(false);
    setNavSection('beranda');
    setLoadingSearch(true);

    fetch(`/api/youtube/search?q=${encodeURIComponent(trimmed)}`)
      .then(async (res) => (await res.json()) as { items?: MediaItem[]; directMatch?: MediaItem })
      .then((data) => {
        const items: MediaItem[] = (data.items || []).map((it) => ({
          ...it,
          sourceType: 'youtube',
        }));
        setSearchResults(items);
        cacheKnownItems(items);
      })
      .catch(() => {
        // handled gracefully
      })
      .finally(() => setLoadingSearch(false));
  };

  // Initialize persistent ProceduralPlayerEngine, HTMLVideoElement, and YouTubePlayerController once
  useEffect(() => {
    const proc = new ProceduralPlayerEngine();
    procEngineRef.current = proc;

    const ytCtrl = new YouTubePlayerController({
      onStateChange: (state) => {
        const cur = activeItemRef.current;
        if (!cur || cur.sourceType !== 'youtube') return;
        if (state === 'playing') {
          setIsPlaying(true);
          setYtEmbedError(null);
          const dur = ytControllerRef.current?.getDuration();
          if (dur && dur > 0) setDuration(dur);
        } else if (state === 'paused') {
          setIsPlaying(false);
        } else if (state === 'ended') {
          if (repeatModeRef.current === 'one') {
            ytControllerRef.current?.seekTo(0);
            ytControllerRef.current?.play();
          } else {
            handleNextRef.current();
          }
        }
      },
      onError: (code) => {
        const cur = activeItemRef.current;
        if (!cur || cur.sourceType !== 'youtube') return;
        if (code === 101 || code === 150) {
          setYtEmbedError(
            'Pemilik video YouTube ini menonaktifkan pemutaran sematan (embed). Gunakan tombol Putar Video Berikutnya atau buka langsung di YouTube.'
          );
        } else {
          setYtEmbedError('Video YouTube gagal dimuat. Coba putar video berikutnya.');
        }
        setIsPlaying(false);
      },
    });
    ytControllerRef.current = ytCtrl;

    const video = document.createElement('video');
    video.playsInline = true;
    video.controls = false;
    video.preload = 'metadata';
    video.className = 'w-full h-full object-contain bg-black';
    videoElRef.current = video;

    const onTimeUpdate = () => {
      const cur = activeItemRef.current;
      if (cur && cur.sourceType === 'external') {
        setCurrentTime(video.currentTime || 0);
      }
    };
    const onLoadedMeta = () => {
      const cur = activeItemRef.current;
      if (
        cur &&
        cur.sourceType === 'external' &&
        Number.isFinite(video.duration) &&
        video.duration > 0
      ) {
        setDuration(video.duration);
      }
    };
    const onEnded = () => {
      const cur = activeItemRef.current;
      if (cur && cur.sourceType === 'external') {
        if (repeatModeRef.current === 'one') {
          video.currentTime = 0;
          video.play().catch(() => {});
        } else {
          handleNextRef.current();
        }
      }
    };
    const onNativePlay = () => {
      const cur = activeItemRef.current;
      if (cur && cur.sourceType === 'external') setIsPlaying(true);
    };
    const onNativePause = () => {
      const cur = activeItemRef.current;
      if (cur && cur.sourceType === 'external' && !video.ended) setIsPlaying(false);
    };

    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('loadedmetadata', onLoadedMeta);
    video.addEventListener('ended', onEnded);
    video.addEventListener('play', onNativePlay);
    video.addEventListener('pause', onNativePause);

    return () => {
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('loadedmetadata', onLoadedMeta);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('play', onNativePlay);
      video.removeEventListener('pause', onNativePause);
      video.pause();
      video.srcObject = null;
      video.removeAttribute('src');
      proc.dispose();
      ytCtrl.destroy();
    };
  }, []);

  // Mount persistent <video> and YT.Player inside WatchPlayer's host slots once activeItem appears
  useEffect(() => {
    const vHost = videoHostRef.current;
    const video = videoElRef.current;
    if (activeItem && vHost && video && !vHost.contains(video)) {
      vHost.appendChild(video);
    }

    const yHost = ytHostRef.current;
    const ytCtrl = ytControllerRef.current;
    if (activeItem?.sourceType === 'youtube' && activeItem.youtubeId && yHost && ytCtrl && !ytMountedRef.current) {
      ytMountedRef.current = true;
      ytCtrl.mount(yHost, activeItem.youtubeId).catch(() => {
        setYtEmbedError('Pemutar YouTube gagal diinisialisasi. Periksa koneksi internet.');
      });
    }

    if (!activeItem) {
      ytMountedRef.current = false;
    }
  }, [activeItem]);

  useEffect(() => {
    activeItemRef.current = activeItem;
  }, [activeItem]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);

  // Sync volume & playback rate across YouTube, HTMLVideo, and Synth engines
  useEffect(() => {
    procEngineRef.current?.setVolume(volume, muted);
    ytControllerRef.current?.setVolume(volume, muted);
    if (videoElRef.current) {
      if (activeItem?.sourceType === 'synth') {
        videoElRef.current.muted = true;
      } else {
        videoElRef.current.muted = muted;
        videoElRef.current.volume = volume;
      }
    }
  }, [volume, muted, activeItem]);

  useEffect(() => {
    procEngineRef.current?.setPlaybackRate(playbackRate);
    ytControllerRef.current?.setPlaybackRate(playbackRate);
    if (videoElRef.current) {
      videoElRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Poll currentTime/duration for YouTube & Synth engines
  useEffect(() => {
    if (!activeItem || !isPlaying) return;
    if (activeItem.sourceType === 'external') return;

    const id = window.setInterval(() => {
      if (activeItem.sourceType === 'youtube') {
        const yt = ytControllerRef.current;
        if (!yt) return;
        const t = yt.getCurrentTime();
        const d = yt.getDuration();
        setCurrentTime(t);
        if (d > 0) setDuration(d);
      } else if (activeItem.sourceType === 'synth') {
        const proc = procEngineRef.current;
        if (!proc) return;
        const t = proc.getCurrentTime();
        setCurrentTime(t);
        if (t >= activeItem.durationSec - 0.15) {
          if (repeatModeRef.current === 'one') {
            proc.seek(0);
            setCurrentTime(0);
          } else {
            handleNextRef.current();
          }
        }
      }
    }, 300);

    return () => clearInterval(id);
  }, [activeItem, isPlaying]);

  const displayedCatalog = useMemo(
    () => (searchResults !== null ? searchResults : feedItems),
    [searchResults, feedItems]
  );

  const allItems = useMemo(() => {
    const map = new Map<string, MediaItem>();
    for (const item of [
      ...offlineTracks,
      ...displayedCatalog,
      ...feedItems,
      ...relatedItems,
      ...MEDIA_CATALOG,
    ]) {
      map.set(item.id, item);
    }
    for (const item of Object.values(knownItems)) {
      if (!map.has(item.id)) map.set(item.id, item);
    }
    return Array.from(map.values());
  }, [offlineTracks, displayedCatalog, feedItems, relatedItems, knownItems]);

  const itemsById = useMemo(() => {
    const map = new Map<string, MediaItem>();
    allItems.forEach((it) => map.set(it.id, it));
    return map;
  }, [allItems]);

  const upNextList = useMemo(() => {
    if (!activeItem) return [];
    const seen = new Set<string>([activeItem.id]);
    const list: MediaItem[] = [];
    for (const q of manualQueue) {
      if (!seen.has(q.id)) {
        seen.add(q.id);
        list.push(q);
      }
    }
    for (const rel of relatedItems) {
      if (!seen.has(rel.id)) {
        seen.add(rel.id);
        list.push(rel);
      }
    }
    for (const f of displayedCatalog) {
      if (!seen.has(f.id)) {
        seen.add(f.id);
        list.push(f);
      }
    }
    return list.slice(0, 18);
  }, [activeItem, manualQueue, relatedItems, displayedCatalog]);

  const startPlaybackItem = useCallback(
    (item: MediaItem, mode: PlaybackMode, openFullPlayer: boolean) => {
      const proc = procEngineRef.current;
      const yt = ytControllerRef.current;
      const video = videoElRef.current;

      cacheKnownItems([item]);
      setYtEmbedError(null);
      setActiveItem(item);
      setPlaybackMode(item.isAudioOnlySource ? 'audio' : mode);
      setIsWatchOpen(openFullPlayer);
      setCurrentTime(0);
      setDuration(item.durationSec);
      setHistoryIds((prev) => [item.id, ...prev.filter((id) => id !== item.id)].slice(0, 40));

      if (item.sourceType === 'youtube' && item.youtubeId) {
        proc?.pause();
        if (video) {
          video.pause();
          video.srcObject = null;
          video.removeAttribute('src');
        }
        if (yt) {
          yt.setVolume(volume, muted);
          yt.setPlaybackRate(playbackRate);
          yt.loadVideo(item.youtubeId, true);
        }
        setIsPlaying(true);

        // Fetch full description + real YouTube related videos in background
        fetch(`/api/youtube/video/${item.youtubeId}`)
          .then(async (res) => {
            if (!res.ok) return null;
            return (await res.json()) as { item?: MediaItem; related?: MediaItem[] };
          })
          .then((details) => {
            if (!details) return;
            if (details.item && activeItemRef.current?.youtubeId === item.youtubeId) {
              const merged: MediaItem = {
                ...item,
                ...details.item,
                sourceType: 'youtube',
                channelAvatarUrl: item.channelAvatarUrl || details.item.channelAvatarUrl,
              };
              setActiveItem(merged);
              cacheKnownItems([merged]);
              if (details.item.playableInEmbed === false) {
                setYtEmbedError(
                  'Pemilik video YouTube ini membatasi pemutaran di luar YouTube.'
                );
              }
            }
            if (Array.isArray(details.related) && details.related.length > 0) {
              const rel = details.related.map((r) => ({ ...r, sourceType: 'youtube' as const }));
              setRelatedItems(rel);
              cacheKnownItems(rel);
            }
          })
          .catch(() => {
            // keep existing metadata
          });
      } else if (item.sourceType === 'synth') {
        yt?.pause();
        if (proc) {
          proc.load(item, 0);
          proc.setVolume(volume, muted);
          proc.setPlaybackRate(playbackRate);
          proc.play();
        }
        if (video) {
          video.pause();
          video.removeAttribute('src');
          if (proc) video.srcObject = proc.getCaptureStream();
          video.muted = true;
          video.playbackRate = playbackRate;
          video.play().catch(() => {});
        }
        setIsPlaying(true);
      } else if (video) {
        yt?.pause();
        proc?.pause();
        video.srcObject = null;
        video.src = item.externalUrl || '';
        video.muted = muted;
        video.volume = volume;
        video.playbackRate = playbackRate;
        video.currentTime = 0;
        video
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
    },
    [cacheKnownItems, muted, playbackRate, volume]
  );

  const handleTogglePlay = useCallback(() => {
    const cur = activeItemRef.current;
    const proc = procEngineRef.current;
    const yt = ytControllerRef.current;
    const video = videoElRef.current;
    if (!cur) return;

    if (isPlayingRef.current) {
      if (cur.sourceType === 'youtube') {
        yt?.pause();
      } else if (cur.sourceType === 'synth') {
        proc?.pause();
        video?.pause();
      } else {
        video?.pause();
      }
      setIsPlaying(false);
    } else {
      if (cur.sourceType === 'youtube') {
        yt?.play();
      } else if (cur.sourceType === 'synth') {
        proc?.play();
        video?.play().catch(() => {});
      } else {
        video?.play().catch(() => {});
      }
      setIsPlaying(true);
    }
  }, []);

  const handleSeek = useCallback((sec: number) => {
    const cur = activeItemRef.current;
    if (!cur) return;
    const maxDur = duration || cur.durationSec || 1;
    const clamped = Math.max(0, Math.min(maxDur, sec));
    setCurrentTime(clamped);
    if (cur.sourceType === 'youtube') {
      ytControllerRef.current?.seekTo(clamped);
    } else if (cur.sourceType === 'synth') {
      procEngineRef.current?.seek(clamped);
    } else if (videoElRef.current) {
      videoElRef.current.currentTime = clamped;
    }
  }, [duration]);

  const handleNext = useCallback(() => {
    const cur = activeItemRef.current;
    if (!cur) return;

    if (manualQueue.length > 0) {
      const [nextQueued, ...restQueue] = manualQueue;
      setManualQueue(restQueue);
      startPlaybackItem(nextQueued, playbackMode, isWatchOpen);
      return;
    }

    const poolSource = upNextList.length > 0 ? upNextList : displayedCatalog;
    if (poolSource.length === 0) {
      if (repeatMode === 'all' || repeatMode === 'one') handleSeek(0);
      return;
    }

    let nextItem: MediaItem | undefined;
    if (shuffle) {
      const candidates = poolSource.filter((it) => it.id !== cur.id);
      nextItem = candidates[Math.floor(Math.random() * candidates.length)] || poolSource[0];
    } else {
      nextItem = poolSource[0];
    }

    if (nextItem) {
      startPlaybackItem(nextItem, playbackMode, isWatchOpen);
    } else {
      setIsPlaying(false);
    }
  }, [
    displayedCatalog,
    handleSeek,
    isWatchOpen,
    manualQueue,
    playbackMode,
    repeatMode,
    shuffle,
    startPlaybackItem,
    upNextList,
  ]);

  const handlePrev = useCallback(() => {
    const cur = activeItemRef.current;
    if (!cur) return;
    if (currentTime > 4) {
      handleSeek(0);
      return;
    }
    const prevId = historyIds[1];
    const prevItem = prevId ? itemsById.get(prevId) : undefined;
    if (prevItem) {
      startPlaybackItem(prevItem, playbackMode, isWatchOpen);
    } else {
      handleSeek(0);
    }
  }, [currentTime, handleSeek, historyIds, isWatchOpen, itemsById, playbackMode, startPlaybackItem]);

  useEffect(() => {
    handleNextRef.current = handleNext;
    handlePrevRef.current = handlePrev;
    handleTogglePlayRef.current = handleTogglePlay;
    handleSeekRef.current = handleSeek;
  }, [handleNext, handlePrev, handleTogglePlay, handleSeek]);

  // Sleep Timer countdown
  useEffect(() => {
    if (sleepEndAtMs === null) {
      setSleepMinutesLeft(null);
      return;
    }
    const tick = () => {
      const diffMs = sleepEndAtMs - Date.now();
      if (diffMs <= 0) {
        setSleepEndAtMs(null);
        setSleepMinutesLeft(null);
        ytControllerRef.current?.pause();
        procEngineRef.current?.pause();
        videoElRef.current?.pause();
        setIsPlaying(false);
        showToast('Pengatur waktu tidur aktif — pemutaran dijeda.');
      } else {
        setSleepMinutesLeft(diffMs / 60000);
      }
    };
    tick();
    const timer = window.setInterval(tick, 5000);
    return () => clearInterval(timer);
  }, [sleepEndAtMs, showToast]);

  // Media Session API for OS & hardware media controls
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    if (!activeItem) {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = 'none';
      return;
    }

    const thumb = getThumbnailDataUrl(activeItem);
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: activeItem.title,
        artist: activeItem.channel,
        album: playbackMode === 'audio' ? 'EMYU · Musik Latar' : 'EMYU · Video YouTube',
        artwork: thumb ? [{ src: thumb, sizes: '480x360', type: 'image/jpeg' }] : [],
      });
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    } catch {
      // ignore
    }

    const safeHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // ignore
      }
    };

    safeHandler('play', () => {
      if (!isPlayingRef.current) handleTogglePlayRef.current();
    });
    safeHandler('pause', () => {
      if (isPlayingRef.current) handleTogglePlayRef.current();
    });
    safeHandler('previoustrack', () => handlePrevRef.current());
    safeHandler('nexttrack', () => handleNextRef.current());
    safeHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        handleSeekRef.current(details.seekTime);
      }
    });
  }, [activeItem, isPlaying, playbackMode]);

  const pipSupported =
    typeof document !== 'undefined' &&
    'pictureInPictureEnabled' in document &&
    Boolean(document.pictureInPictureEnabled);

  const handleRequestPip = useCallback(async () => {
    const video = videoElRef.current;
    if (!video || !pipSupported) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      showToast('Picture-in-Picture tersedia untuk media lokal/langsung.');
    }
  }, [pipSupported, showToast]);

  const handleToggleSave = useCallback(
    (id: string) => {
      const target = itemsById.get(id);
      if (target) cacheKnownItems([target]);
      setSavedIds((prev) => {
        const exists = prev.includes(id);
        showToast(exists ? 'Dihapus dari tersimpan' : 'Disimpan ke koleksi');
        return exists ? prev.filter((x) => x !== id) : [id, ...prev];
      });
    },
    [cacheKnownItems, itemsById, showToast]
  );

  const handleAddToQueue = useCallback(
    (item: MediaItem) => {
      cacheKnownItems([item]);
      setManualQueue((prev) => {
        if (prev.some((x) => x.id === item.id)) {
          showToast('Sudah ada di antrean putar');
          return prev;
        }
        showToast(`Ditambahkan ke antrean: ${item.title}`);
        return [...prev, item];
      });
    },
    [cacheKnownItems, showToast]
  );

  const handleClosePlayer = useCallback(() => {
    ytControllerRef.current?.pause();
    procEngineRef.current?.pause();
    if (videoElRef.current) {
      videoElRef.current.pause();
      videoElRef.current.srcObject = null;
      videoElRef.current.removeAttribute('src');
    }
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture().catch(() => {});
    }
    setIsPlaying(false);
    setActiveItem(null);
    setIsWatchOpen(false);
    ytMountedRef.current = false;
  }, []);

  const handleImportMedia = useCallback(
    (item: MediaItem, autoPlayAudioOnly: boolean) => {
      cacheKnownItems([item]);
      setFeedItems((prev) => [item, ...prev.filter((x) => x.id !== item.id)]);
      startPlaybackItem(item, autoPlayAudioOnly ? 'audio' : 'video', !autoPlayAudioOnly);
      showToast(
        autoPlayAudioOnly
          ? `Memutar di Mode Musik Latar: ${item.title}`
          : `Memutar: ${item.title}`
      );
    },
    [cacheKnownItems, startPlaybackItem, showToast]
  );

  const handleImportLocalFiles = useCallback(
    async (files: File[], albumName: string, autoPlayAudioOnly = true) => {
      if (files.length === 0) return;
      setIsImportingOffline(true);
      try {
        const saved = await saveFilesToOfflineStore(files, albumName);
        if (saved.length === 0) {
          showToast('Tidak ada file audio/video yang didukung.');
          return;
        }
        setOfflineTracks((prev) => [...saved, ...prev]);

        const cleanAlbum = albumName.trim();
        if (cleanAlbum) {
          const newIds = saved.map((s) => s.id);
          setAlbums((prev) => {
            const existingIdx = prev.findIndex(
              (a) => a.title.toLowerCase() === cleanAlbum.toLowerCase()
            );
            if (existingIdx >= 0) {
              return prev.map((a, idx) =>
                idx === existingIdx
                  ? { ...a, itemIds: [...a.itemIds, ...newIds] }
                  : a
              );
            }
            const created: AlbumItem = {
              id: `alb_${Date.now()}`,
              title: cleanAlbum,
              artist: saved[0]?.channel || 'Musik Lokal',
              year: String(new Date().getFullYear()),
              description: `${saved.length} trek musik lokal tersimpan untuk pemutaran offline.`,
              accentColor: '#ef4444',
              itemIds: newIds,
            };
            return [created, ...prev];
          });
        }

        const [first, ...rest] = saved;
        if (rest.length > 0) setManualQueue(rest);
        const playAudio = first.isAudioOnlySource || autoPlayAudioOnly;
        startPlaybackItem(first, playAudio ? 'audio' : 'video', !playAudio);
        showToast(
          cleanAlbum
            ? `${saved.length} file disimpan offline & ditambahkan ke album "${cleanAlbum}"`
            : `${saved.length} file disimpan untuk pemutaran offline`
        );
      } catch {
        showToast('Gagal menyimpan file ke penyimpanan lokal perangkat.');
      } finally {
        setIsImportingOffline(false);
      }
    },
    [startPlaybackItem, showToast]
  );

  const handleDeleteOfflineTrack = useCallback(
    async (id: string) => {
      const target = offlineTracks.find((t) => t.id === id);
      if (activeItemRef.current?.id === id) {
        handleClosePlayer();
      }
      await deleteOfflineTrack(id).catch(() => {});
      if (target?.externalUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(target.externalUrl);
      }
      setOfflineTracks((prev) => prev.filter((t) => t.id !== id));
      setSavedIds((prev) => prev.filter((x) => x !== id));
      setHistoryIds((prev) => prev.filter((x) => x !== id));
      setPlaylists((prev) =>
        prev.map((pl) => ({ ...pl, itemIds: pl.itemIds.filter((x) => x !== id) }))
      );
      setAlbums((prev) =>
        prev.map((alb) => ({ ...alb, itemIds: alb.itemIds.filter((x) => x !== id) }))
      );
      showToast('Lagu offline dihapus dari perangkat');
    },
    [handleClosePlayer, offlineTracks, showToast]
  );

  const handleClearOfflineTracks = useCallback(async () => {
    const ids = new Set(offlineTracks.map((t) => t.id));
    if (activeItemRef.current && ids.has(activeItemRef.current.id)) {
      handleClosePlayer();
    }
    await clearAllOfflineTracks().catch(() => {});
    for (const t of offlineTracks) {
      if (t.externalUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(t.externalUrl);
      }
    }
    setOfflineTracks([]);
    setSavedIds((prev) => prev.filter((x) => !ids.has(x)));
    setHistoryIds((prev) => prev.filter((x) => !ids.has(x)));
    setPlaylists((prev) =>
      prev.map((pl) => ({ ...pl, itemIds: pl.itemIds.filter((x) => !ids.has(x)) }))
    );
    setAlbums((prev) =>
      prev.map((alb) => ({ ...alb, itemIds: alb.itemIds.filter((x) => !ids.has(x)) }))
    );
    showToast('Semua musik offline di perangkat telah dikosongkan');
  }, [handleClosePlayer, offlineTracks, showToast]);

  const handlePlayAllOffline = useCallback(
    (shufflePlay: boolean) => {
      if (offlineTracks.length === 0) return;
      const list = [...offlineTracks];
      if (shufflePlay) {
        for (let i = list.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [list[i], list[j]] = [list[j], list[i]];
        }
      }
      setShuffle(shufflePlay);
      const [first, ...rest] = list;
      setManualQueue(rest);
      startPlaybackItem(first, 'audio', false);
      showToast(
        shufflePlay
          ? `Memutar acak ${list.length} musik offline`
          : `Memutar ${list.length} musik offline di latar belakang`
      );
    },
    [offlineTracks, startPlaybackItem, showToast]
  );

  const handleCreateAlbum = useCallback(
    (data: { title: string; artist: string; year: string; description: string }) => {
      const created: AlbumItem = {
        id: `alb_${Date.now()}`,
        title: data.title,
        artist: data.artist,
        year: data.year,
        description: data.description,
        accentColor: '#ef4444',
        itemIds: [],
      };
      setAlbums((prev) => [created, ...prev]);
      setSelectedAlbumId(created.id);
      showToast(`Album "${data.title}" dibuat`);
    },
    [showToast]
  );

  const handleDeleteAlbum = useCallback(
    (albumId: string) => {
      setAlbums((prev) => prev.filter((a) => a.id !== albumId));
      if (selectedAlbumId === albumId) setSelectedAlbumId(null);
      showToast('Album dihapus');
    },
    [selectedAlbumId, showToast]
  );

  const handleToggleTrackInAlbum = useCallback(
    (albumId: string, trackId: string) => {
      const target = itemsById.get(trackId);
      if (target) cacheKnownItems([target]);
      setAlbums((prev) =>
        prev.map((alb) => {
          if (alb.id !== albumId) return alb;
          const exists = alb.itemIds.includes(trackId);
          return {
            ...alb,
            itemIds: exists
              ? alb.itemIds.filter((x) => x !== trackId)
              : [...alb.itemIds, trackId],
          };
        })
      );
    },
    [cacheKnownItems, itemsById]
  );

  const handlePlayAlbum = useCallback(
    (album: AlbumItem, shufflePlay: boolean) => {
      const resolved = album.itemIds
        .map((id) => itemsById.get(id))
        .filter((x): x is MediaItem => Boolean(x));
      if (resolved.length === 0) {
        showToast('Album ini masih kosong. Tambahkan lagu terlebih dahulu.');
        return;
      }
      const list = [...resolved];
      if (shufflePlay) {
        for (let i = list.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [list[i], list[j]] = [list[j], list[i]];
        }
      }
      setShuffle(shufflePlay);
      const [first, ...rest] = list;
      setManualQueue(rest);
      startPlaybackItem(first, 'audio', false);
      showToast(`Memutar album "${album.title}" di latar belakang`);
    },
    [itemsById, startPlaybackItem, showToast]
  );

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newPlaylistName.trim();
    if (!name) return;
    const pl: CustomPlaylist = {
      id: `pl_${Date.now()}`,
      name,
      itemIds: [],
    };
    setPlaylists((prev) => [pl, ...prev]);
    setSelectedPlaylistId(pl.id);
    setNewPlaylistName('');
    showToast(`Playlist "${name}" dibuat`);
  };

  const handleDeletePlaylist = (plId: string) => {
    setPlaylists((prev) => {
      const next = prev.filter((p) => p.id !== plId);
      if (selectedPlaylistId === plId) {
        setSelectedPlaylistId(next[0]?.id ?? null);
      }
      return next;
    });
    showToast('Playlist dihapus');
  };

  const handleToggleTrackInPlaylist = (plId: string, itemId: string) => {
    const target = itemsById.get(itemId);
    if (target) cacheKnownItems([target]);
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== plId) return pl;
        const exists = pl.itemIds.includes(itemId);
        return {
          ...pl,
          itemIds: exists ? pl.itemIds.filter((x) => x !== itemId) : [...pl.itemIds, itemId],
        };
      })
    );
  };

  const handlePlayPlaylist = (pl: CustomPlaylist) => {
    const resolved = pl.itemIds
      .map((id) => itemsById.get(id))
      .filter((x): x is MediaItem => Boolean(x));
    if (resolved.length === 0) {
      showToast('Playlist ini masih kosong. Tambahkan lagu terlebih dahulu.');
      return;
    }
    const [first, ...rest] = resolved;
    setManualQueue(rest);
    startPlaybackItem(first, 'audio', false);
    showToast(`Memutar playlist "${pl.name}" di latar belakang`);
  };

  const savedItems = useMemo(
    () => savedIds.map((id) => itemsById.get(id)).filter((x): x is MediaItem => Boolean(x)),
    [savedIds, itemsById]
  );

  const historyItems = useMemo(
    () => historyIds.map((id) => itemsById.get(id)).filter((x): x is MediaItem => Boolean(x)),
    [historyIds, itemsById]
  );

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId) ?? playlists[0] ?? null,
    [playlists, selectedPlaylistId]
  );

  const navigateTo = (section: NavSection) => {
    setNavSection(section);
    setIsWatchOpen(false);
    if (section === 'tersimpan') setCollectionTab('tersimpan');
    if (section === 'riwayat') setCollectionTab('riwayat');
  };

  const hasMiniBar = Boolean(activeItem && !isWatchOpen);

  return (
    <div className="min-h-screen bg-[#0f0f12] text-[#f4f4f6] flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-30 h-16 px-4 lg:px-6 bg-[#0f0f12]/95 backdrop-blur-md border-b border-[#202026] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSearchResults(null);
              navigateTo('beranda');
            }}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="w-9 h-9 rounded-xl bg-[#ef4444] flex items-center justify-center shadow-md shadow-[#ef4444]/20">
              <Play className="w-4 h-4 text-white fill-current ml-0.5" />
            </div>
            <div>
              <span className="font-display font-extrabold text-lg tracking-tight text-white">
                EMYU
              </span>
              <span className="hidden sm:inline ml-2 text-xs text-[#a1a1aa]">
                YouTube &amp; Musik Latar
              </span>
            </div>
          </button>
        </div>

        {/* Live YouTube Search Bar */}
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-xl">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-[#a1a1aa] absolute left-3.5 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (isWatchOpen) setIsWatchOpen(false);
              }}
              placeholder="Cari di YouTube atau tempel tautan video..."
              aria-label="Cari di YouTube"
              className="w-full h-10 pl-10 pr-9 rounded-xl bg-[#18181c] border border-[#27272f] text-sm text-[#f4f4f6] placeholder:text-[#71717a] focus:outline-none focus:border-[#ef4444]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults(null);
                }}
                aria-label="Hapus pencarian"
                className="absolute right-2 w-7 h-7 rounded-md hover:bg-[#232329] text-[#a1a1aa] flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </form>

        {/* Import Button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#232329] hover:bg-[#2d2d35] text-xs sm:text-sm font-medium text-[#f4f4f6] inline-flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Upload className="w-4 h-4 text-[#ef4444]" />
            <span className="hidden sm:inline">Impor URL / File</span>
            <span className="sm:hidden">Impor</span>
          </button>
        </div>
      </header>

      {/* Main Shell */}
      <div className="flex flex-1 min-w-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-56 shrink-0 flex-col justify-between border-r border-[#202026] bg-[#0f0f12] p-3 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto emyu-scroll">
          <nav className="flex flex-col gap-1" aria-label="Navigasi utama">
            {[
              { id: 'beranda' as const, label: 'Beranda', icon: Home },
              { id: 'musik' as const, label: 'Musik Latar', icon: Headphones },
              { id: 'album' as const, label: 'Album', icon: Disc3 },
              {
                id: 'offline' as const,
                label: 'Musik Offline',
                icon: HardDrive,
                count: offlineTracks.length,
              },
              { id: 'playlist' as const, label: 'Playlist Saya', icon: ListMusic },
              { id: 'tersimpan' as const, label: 'Tersimpan', icon: Bookmark },
              { id: 'riwayat' as const, label: 'Riwayat Putar', icon: History },
            ].map((item) => {
              const Icon = item.icon;
              const isCurrent = !isWatchOpen && navSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`min-h-[42px] px-3.5 rounded-xl text-sm font-medium flex items-center justify-between gap-2 transition-colors whitespace-nowrap ${
                    isCurrent
                      ? 'bg-[#232329] text-white'
                      : 'text-[#a1a1aa] hover:bg-[#18181c] hover:text-[#f4f4f6]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${isCurrent ? 'text-[#ef4444]' : ''}`} />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span className="text-[11px] font-mono-num text-[#a1a1aa]">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="mt-5 pt-4 border-t border-[#202026]">
              <div className="px-3 mb-2 text-xs font-semibold text-[#71717a] uppercase tracking-wider">
                Playlist Cepat
              </div>
              <div className="flex flex-col gap-1">
                {playlists.slice(0, 4).map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlaylistId(pl.id);
                      navigateTo('playlist');
                    }}
                    className="min-h-[38px] px-3 rounded-lg text-xs text-[#d4d4d8] hover:bg-[#18181c] flex items-center justify-between gap-2 text-left"
                  >
                    <span className="truncate">{pl.name}</span>
                    <span className="text-[11px] font-mono-num text-[#71717a]">
                      {pl.itemIds.length}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </nav>

          {sleepMinutesLeft !== null && (
            <div className="mt-4 p-3 rounded-xl bg-[#18181c] border border-[#27272f] text-xs text-[#d4d4d8]">
              <div className="flex items-center gap-1.5 text-[#fca5a5] font-medium">
                <Clock className="w-3.5 h-3.5" />
                <span>Timer Tidur Aktif</span>
              </div>
              <div className="mt-1 text-[#a1a1aa]">
                Berhenti dalam {Math.ceil(sleepMinutesLeft)} menit
              </div>
            </div>
          )}
        </aside>

        {/* Main Content Viewport */}
        <main
          className={`flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 ${
            hasMiniBar ? 'pb-36 lg:pb-24' : 'pb-24 lg:pb-10'
          }`}
        >
          {/* Persistent WatchPlayer container: never uses display:none when minimized so YouTube iframe & audio stay active! */}
          {activeItem && (
            <div
              className={
                isWatchOpen
                  ? 'block'
                  : 'fixed bottom-1 right-1 w-2 h-2 opacity-[0.01] pointer-events-none -z-10 overflow-hidden'
              }
            >
              <WatchPlayer
                item={activeItem}
                upNext={upNextList}
                isPlaying={isPlaying}
                currentTime={currentTime}
                duration={duration || activeItem.durationSec}
                playbackMode={playbackMode}
                repeatMode={repeatMode}
                shuffle={shuffle}
                playbackRate={playbackRate}
                volume={volume}
                muted={muted}
                sleepMinutesLeft={sleepMinutesLeft}
                isSaved={savedIds.includes(activeItem.id)}
                pipSupported={pipSupported}
                ytEmbedError={ytEmbedError}
                ytHostRef={ytHostRef}
                videoHostRef={videoHostRef}
                onTogglePlay={handleTogglePlay}
                onSeek={handleSeek}
                onPrev={handlePrev}
                onNext={handleNext}
                onSetPlaybackMode={(mode) => setPlaybackMode(mode)}
                onCycleRepeat={() =>
                  setRepeatMode((prev) =>
                    prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'
                  )
                }
                onToggleShuffle={() => setShuffle((prev) => !prev)}
                onChangeRate={(rate) => setPlaybackRate(rate)}
                onChangeVolume={(vol) => {
                  setVolume(vol);
                  if (vol > 0 && muted) setMuted(false);
                }}
                onToggleMute={() => setMuted((prev) => !prev)}
                onSetSleepTimer={(mins) =>
                  setSleepEndAtMs(mins ? Date.now() + mins * 60_000 : null)
                }
                onRequestPip={handleRequestPip}
                onToggleSave={handleToggleSave}
                onAddToQueue={handleAddToQueue}
                onMinimize={() => setIsWatchOpen(false)}
                onSelectUpNext={(nextItem) =>
                  startPlaybackItem(nextItem, playbackMode, true)
                }
              />
            </div>
          )}

          {/* Browse Sections */}
          {!isWatchOpen && (
            <div className="flex flex-col gap-6">
              {/* BERANDA */}
              {navSection === 'beranda' && (
                <>
                  {/* Category Filter Bar */}
                  <div className="flex items-center gap-2 overflow-x-auto emyu-scroll pb-1">
                    {CATEGORIES.map((cat) => {
                      const active = selectedCategory === cat.id && searchResults === null;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setSearchResults(null);
                            setSelectedCategory(cat.id);
                          }}
                          className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-[#f4f4f6] text-[#0f0f12]'
                              : 'bg-[#18181c] hover:bg-[#232329] text-[#d4d4d8]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick Background Audio Callout */}
                  {!activeItem && (
                    <section className="p-4 sm:p-5 rounded-2xl bg-[#16161b] border border-[#232329] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start sm:items-center gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-[#ef4444]/15 text-[#ef4444] flex items-center justify-center shrink-0">
                          <Headphones className="w-5 h-5" />
                        </div>
                        <div>
                          <h1 className="font-display font-bold text-base sm:text-lg text-white">
                            Tonton YouTube atau Putar di Latar Belakang
                          </h1>
                          <p className="text-xs sm:text-sm text-[#a1a1aa] mt-0.5">
                            Cari video YouTube favorit dan aktifkan Mode Musik Latar untuk mendengarkan sambil menjelajah tab lain.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const starter = displayedCatalog[0];
                          if (starter) {
                            startPlaybackItem(starter, 'audio', false);
                            showToast(`Memutar di latar belakang: ${starter.title}`);
                          }
                        }}
                        disabled={displayedCatalog.length === 0}
                        className="min-h-[42px] px-4 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] disabled:opacity-50 text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>Putar Musik Latar</span>
                      </button>
                    </section>
                  )}

                  {feedError && (
                    <div className="px-4 py-2.5 rounded-xl bg-[#1f181a] border border-[#452429] text-xs text-[#fca5a5]">
                      {feedError}
                    </div>
                  )}

                  {(loadingFeed || loadingSearch) && (
                    <div className="py-12 flex items-center justify-center gap-2.5 text-sm text-[#a1a1aa]">
                      <Loader2 className="w-5 h-5 animate-spin text-[#ef4444]" />
                      <span>
                        {loadingSearch
                          ? `Mencari "${searchQuery}" di YouTube...`
                          : 'Memuat daftar video YouTube...'}
                      </span>
                    </div>
                  )}

                  {!loadingFeed && !loadingSearch && displayedCatalog.length === 0 && (
                    <div className="py-16 text-center rounded-2xl bg-[#16161b] border border-[#232329]">
                      <p className="text-sm text-[#a1a1aa]">
                        Tidak ditemukan video YouTube untuk pencarian &ldquo;{searchQuery}&rdquo;.
                      </p>
                    </div>
                  )}

                  {!loadingFeed && !loadingSearch && displayedCatalog.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6">
                      {displayedCatalog.map((item) => (
                        <MediaCard
                          key={item.id}
                          item={item}
                          isActive={activeItem?.id === item.id}
                          isSaved={savedIds.includes(item.id)}
                          onPlay={(selected, mode) =>
                            startPlaybackItem(selected, mode, mode === 'video')
                          }
                          onToggleSave={handleToggleSave}
                          onAddToQueue={handleAddToQueue}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* MUSIK LATAR VIEW */}
              {navSection === 'musik' && (
                <section className="flex flex-col gap-5">
                  <div className="p-5 rounded-2xl bg-[#16161b] border border-[#232329] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h1 className="font-display font-bold text-lg sm:text-xl text-white">
                        Mode Musik &amp; Audio Latar Belakang
                      </h1>
                      <p className="text-xs sm:text-sm text-[#a1a1aa] mt-1">
                        Putar video YouTube sebagai audio latar tanpa memenuhi layar—kendalikan lewat Mini-Player di bawah.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (displayedCatalog.length === 0) return;
                        const [first, ...rest] = displayedCatalog;
                        setManualQueue(rest);
                        startPlaybackItem(first, 'audio', false);
                        showToast('Memutar semua hasil YouTube dalam Mode Musik Latar');
                      }}
                      className="min-h-[42px] px-4 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] text-white text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Putar Semua (Audio)</span>
                    </button>
                  </div>

                  <div className="flex flex-col divide-y divide-[#202026] rounded-2xl bg-[#16161b] border border-[#232329] overflow-hidden">
                    {displayedCatalog.map((item, idx) => {
                      const isCurrent = activeItem?.id === item.id;
                      return (
                        <div
                          key={item.id}
                          className={`p-3 sm:px-5 flex items-center justify-between gap-3 transition-colors ${
                            isCurrent ? 'bg-[#202028]' : 'hover:bg-[#1b1b22]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => startPlaybackItem(item, 'audio', false)}
                            className="flex items-center gap-3.5 min-w-0 flex-1 text-left"
                          >
                            <span className="w-6 text-xs font-mono-num text-[#71717a] text-center shrink-0">
                              {isCurrent && isPlaying ? '▶' : idx + 1}
                            </span>
                            <img
                              src={getThumbnailDataUrl(item)}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="w-16 h-10 rounded-lg object-cover shrink-0 bg-[#232329]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-semibold text-[#f4f4f6] truncate">
                                {item.title}
                              </div>
                              <div className="text-xs text-[#a1a1aa] truncate">
                                {item.channel} · {formatDuration(item.durationSec)}
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startPlaybackItem(item, 'video', true)}
                              className="hidden sm:inline-flex min-h-[38px] px-3 rounded-lg bg-[#232329] hover:bg-[#2d2d35] text-xs font-medium text-[#d4d4d8] items-center whitespace-nowrap"
                            >
                              Tonton Video
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleSave(item.id)}
                              aria-label="Simpan"
                              className={`min-w-[40px] min-h-[40px] rounded-lg hover:bg-[#232329] flex items-center justify-center ${
                                savedIds.includes(item.id) ? 'text-[#ef4444]' : 'text-[#a1a1aa]'
                              }`}
                            >
                              <Bookmark
                                className={`w-4 h-4 ${
                                  savedIds.includes(item.id) ? 'fill-current' : ''
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* ALBUM VIEW */}
              {navSection === 'album' && (
                <AlbumSection
                  albums={albums}
                  allItems={allItems}
                  itemsById={itemsById}
                  activeItemId={activeItem?.id ?? null}
                  isPlaying={isPlaying}
                  selectedAlbumId={selectedAlbumId}
                  onSelectAlbum={setSelectedAlbumId}
                  onCreateAlbum={handleCreateAlbum}
                  onDeleteAlbum={handleDeleteAlbum}
                  onToggleTrackInAlbum={handleToggleTrackInAlbum}
                  onPlayAlbum={handlePlayAlbum}
                  onPlayTrack={startPlaybackItem}
                  onAddToQueue={handleAddToQueue}
                />
              )}

              {/* MUSIK OFFLINE LOKAL VIEW */}
              {navSection === 'offline' && (
                <OfflineMusicSection
                  tracks={offlineTracks}
                  activeItemId={activeItem?.id ?? null}
                  isPlaying={isPlaying}
                  isImporting={isImportingOffline}
                  onImportFiles={(files, albumName) =>
                    handleImportLocalFiles(files, albumName, true)
                  }
                  onPlayTrack={startPlaybackItem}
                  onPlayAllOffline={handlePlayAllOffline}
                  onAddToQueue={handleAddToQueue}
                  onDeleteTrack={handleDeleteOfflineTrack}
                  onClearAll={handleClearOfflineTracks}
                />
              )}

              {/* PLAYLIST VIEW */}
              {navSection === 'playlist' && (
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-4 flex flex-col gap-4">
                    <form
                      onSubmit={handleCreatePlaylist}
                      className="p-4 rounded-2xl bg-[#16161b] border border-[#232329] flex flex-col gap-3"
                    >
                      <h1 className="font-display font-bold text-base text-white">
                        Playlist Saya
                      </h1>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newPlaylistName}
                          onChange={(e) => setNewPlaylistName(e.target.value)}
                          placeholder="Nama playlist baru..."
                          className="flex-1 h-10 px-3 rounded-xl bg-[#0f0f12] border border-[#27272f] text-sm text-[#f4f4f6] focus:outline-none focus:border-[#ef4444]"
                        />
                        <button
                          type="submit"
                          aria-label="Buat playlist"
                          className="min-h-[40px] px-3.5 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Buat</span>
                        </button>
                      </div>
                    </form>

                    <div className="flex flex-col gap-2">
                      {playlists.map((pl) => {
                        const selected = activePlaylist?.id === pl.id;
                        return (
                          <div
                            key={pl.id}
                            className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                              selected
                                ? 'bg-[#202028] border-[#ef4444]/60'
                                : 'bg-[#16161b] border-[#232329] hover:bg-[#1b1b22]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedPlaylistId(pl.id)}
                              className="flex-1 text-left min-w-0"
                            >
                              <div className="text-sm font-semibold text-white truncate">
                                {pl.name}
                              </div>
                              <div className="text-xs text-[#a1a1aa] mt-0.5">
                                {pl.itemIds.length} video/lagu
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePlaylist(pl.id)}
                              aria-label={`Hapus playlist ${pl.name}`}
                              className="min-w-[38px] min-h-[38px] rounded-lg hover:bg-[#2a2a33] text-[#a1a1aa] hover:text-[#f87171] flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-8">
                    {activePlaylist ? (
                      <div className="p-5 rounded-2xl bg-[#16161b] border border-[#232329] flex flex-col gap-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#232329]">
                          <div>
                            <h2 className="font-display font-bold text-lg text-white">
                              {activePlaylist.name}
                            </h2>
                            <p className="text-xs text-[#a1a1aa] mt-0.5">
                              {activePlaylist.itemIds.length} item tersimpan di playlist ini
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setAddingToPlaylistId((prev) =>
                                  prev === activePlaylist.id ? null : activePlaylist.id
                                )
                              }
                              className="min-h-[40px] px-3.5 rounded-xl bg-[#232329] hover:bg-[#2d2d35] text-xs font-medium text-[#f4f4f6] inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Plus className="w-4 h-4" />
                              <span>Kelola Video</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePlayPlaylist(activePlaylist)}
                              className="min-h-[40px] px-4 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Headphones className="w-4 h-4" />
                              <span>Putar Semua (Latar)</span>
                            </button>
                          </div>
                        </div>

                        {addingToPlaylistId === activePlaylist.id && (
                          <div className="p-3 rounded-xl bg-[#0f0f12] border border-[#27272f] flex flex-col gap-2 max-h-64 overflow-y-auto emyu-scroll">
                            <div className="text-xs font-semibold text-[#d4d4d8]">
                              Centang untuk menambahkan atau menghapus dari playlist:
                            </div>
                            {allItems.map((it) => {
                              const checked = activePlaylist.itemIds.includes(it.id);
                              return (
                                <label
                                  key={it.id}
                                  className="flex items-center gap-2.5 py-1.5 px-2 rounded-lg hover:bg-[#18181c] cursor-pointer text-xs text-[#e4e4e7]"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      handleToggleTrackInPlaylist(activePlaylist.id, it.id)
                                    }
                                    className="w-4 h-4 accent-[#ef4444]"
                                  />
                                  <span className="truncate flex-1">{it.title}</span>
                                  <span className="text-[#71717a] shrink-0">{it.channel}</span>
                                </label>
                              );
                            })}
                          </div>
                        )}

                        {activePlaylist.itemIds.length === 0 ? (
                          <div className="py-10 text-center text-sm text-[#a1a1aa]">
                            Belum ada video di playlist ini. Klik &ldquo;Kelola Video&rdquo; untuk menambahkan dari katalog YouTube.
                          </div>
                        ) : (
                          <div className="flex flex-col divide-y divide-[#232329]">
                            {activePlaylist.itemIds.map((id) => {
                              const track = itemsById.get(id);
                              if (!track) return null;
                              return (
                                <div
                                  key={track.id}
                                  className="py-3 flex items-center justify-between gap-3"
                                >
                                  <button
                                    type="button"
                                    onClick={() => startPlaybackItem(track, 'audio', false)}
                                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                                  >
                                    <img
                                      src={getThumbnailDataUrl(track)}
                                      alt={track.title}
                                      referrerPolicy="no-referrer"
                                      className="w-16 h-10 rounded-md object-cover shrink-0 bg-[#232329]"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="text-sm font-medium text-[#f4f4f6] truncate">
                                        {track.title}
                                      </div>
                                      <div className="text-xs text-[#a1a1aa] truncate">
                                        {track.channel} · {formatDuration(track.durationSec)}
                                      </div>
                                    </div>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleTrackInPlaylist(activePlaylist.id, track.id)
                                    }
                                    aria-label="Hapus dari playlist"
                                    className="min-w-[38px] min-h-[38px] rounded-lg hover:bg-[#232329] text-[#a1a1aa] hover:text-[#f87171] flex items-center justify-center"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-10 rounded-2xl bg-[#16161b] border border-[#232329] text-center text-sm text-[#a1a1aa]">
                        Buat playlist baru di panel kiri untuk menyusun koleksi video dan musik Anda.
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* TERSIMPAN / RIWAYAT VIEW */}
              {(navSection === 'tersimpan' || navSection === 'riwayat') && (
                <section className="flex flex-col gap-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 p-1 rounded-xl bg-[#16161b] border border-[#232329]">
                      <button
                        type="button"
                        onClick={() => {
                          setCollectionTab('tersimpan');
                          setNavSection('tersimpan');
                        }}
                        className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                          collectionTab === 'tersimpan'
                            ? 'bg-[#ef4444] text-white'
                            : 'text-[#a1a1aa] hover:text-white'
                        }`}
                      >
                        Tersimpan ({savedItems.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCollectionTab('riwayat');
                          setNavSection('riwayat');
                        }}
                        className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                          collectionTab === 'riwayat'
                            ? 'bg-[#ef4444] text-white'
                            : 'text-[#a1a1aa] hover:text-white'
                        }`}
                      >
                        Riwayat ({historyItems.length})
                      </button>
                    </div>

                    {collectionTab === 'riwayat' && historyItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setHistoryIds([]);
                          showToast('Riwayat putar dibersihkan');
                        }}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#18181c] hover:bg-[#232329] text-xs font-medium text-[#d4d4d8] inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Bersihkan Riwayat</span>
                      </button>
                    )}
                  </div>

                  {collectionTab === 'tersimpan' ? (
                    savedItems.length === 0 ? (
                      <div className="py-16 text-center rounded-2xl bg-[#16161b] border border-[#232329] text-sm text-[#a1a1aa]">
                        Belum ada video YouTube tersimpan. Ketuk ikon simpan pada kartu video untuk menyimpannya di sini.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6">
                        {savedItems.map((item) => (
                          <MediaCard
                            key={item.id}
                            item={item}
                            isActive={activeItem?.id === item.id}
                            isSaved={true}
                            onPlay={(selected, mode) =>
                              startPlaybackItem(selected, mode, mode === 'video')
                            }
                            onToggleSave={handleToggleSave}
                            onAddToQueue={handleAddToQueue}
                          />
                        ))}
                      </div>
                    )
                  ) : historyItems.length === 0 ? (
                    <div className="py-16 text-center rounded-2xl bg-[#16161b] border border-[#232329] text-sm text-[#a1a1aa]">
                      Riwayat pemutaran Anda masih kosong.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6">
                      {historyItems.map((item) => (
                        <MediaCard
                          key={item.id}
                          item={item}
                          isActive={activeItem?.id === item.id}
                          isSaved={savedIds.includes(item.id)}
                          onPlay={(selected, mode) =>
                            startPlaybackItem(selected, mode, mode === 'video')
                          }
                          onToggleSave={handleToggleSave}
                          onAddToQueue={handleAddToQueue}
                        />
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Persistent Bottom Mini-Player Bar */}
      {hasMiniBar && activeItem && (
        <MiniPlayerBar
          item={activeItem}
          isPlaying={isPlaying}
          currentTime={currentTime}
          playbackMode={playbackMode}
          onTogglePlay={handleTogglePlay}
          onPrev={handlePrev}
          onNext={handleNext}
          onToggleMode={() =>
            setPlaybackMode((prev) => (prev === 'audio' ? 'video' : 'audio'))
          }
          onExpand={() => setIsWatchOpen(true)}
          onClose={handleClosePlayer}
        />
      )}

      {/* Mobile Bottom Navigation (5 concise tabs) */}
      <nav
        aria-label="Navigasi seluler"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-[#141418]/95 backdrop-blur-md border-t border-[#232329] grid grid-cols-5"
      >
        {[
          { id: 'beranda' as const, label: 'Beranda', icon: Home },
          { id: 'album' as const, label: 'Album', icon: Disc3 },
          { id: 'offline' as const, label: 'Offline', icon: HardDrive },
          { id: 'playlist' as const, label: 'Playlist', icon: ListMusic },
          { id: 'tersimpan' as const, label: 'Koleksi', icon: Library },
        ].map((tab) => {
          const Icon = tab.icon;
          const isCurrent =
            !isWatchOpen &&
            (navSection === tab.id || (tab.id === 'tersimpan' && navSection === 'riwayat'));
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigateTo(tab.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                isCurrent ? 'text-[#ef4444]' : 'text-[#a1a1aa]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Import YouTube Link / Local Media Modal */}
      <ImportMediaModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImport={handleImportMedia}
        onImportLocalFiles={handleImportLocalFiles}
      />

      {/* Ephemeral Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed top-20 right-4 z-50 px-4 py-2.5 rounded-xl bg-[#232329] border border-[#34343f] text-xs sm:text-sm font-medium text-white shadow-xl"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
