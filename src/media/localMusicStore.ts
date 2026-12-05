import type { MediaItem } from '../types/media';

const DB_NAME = 'emyu_offline_music_db';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';

export interface StoredLocalTrackRecord {
  id: string;
  title: string;
  channel: string;
  albumName?: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  isAudioOnlySource: boolean;
  addedAt: number;
  blob: Blob;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka database lokal'));
  });
}

function parseTrackFilename(filename: string): { title: string; artist: string } {
  const clean = filename.replace(/\.[^/.]+$/, '').replace(/_/g, ' ').trim();
  const dashIdx = clean.indexOf(' - ');
  if (dashIdx > 1 && dashIdx < clean.length - 3) {
    return {
      artist: clean.slice(0, dashIdx).trim(),
      title: clean.slice(dashIdx + 3).trim(),
    };
  }
  return {
    artist: 'Musik Lokal',
    title: clean || 'Trek Audio Lokal',
  };
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ML';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

function probeMediaDuration(objectUrl: string, isAudio: boolean): Promise<number> {
  return new Promise((resolve) => {
    const el = document.createElement(isAudio ? 'audio' : 'video');
    el.preload = 'metadata';
    const done = (val: number) => {
      el.removeAttribute('src');
      el.load();
      resolve(val > 0 && Number.isFinite(val) ? Math.round(val) : 180);
    };
    const timer = window.setTimeout(() => done(180), 2500);
    el.onloadedmetadata = () => {
      clearTimeout(timer);
      done(el.duration);
    };
    el.onerror = () => {
      clearTimeout(timer);
      done(180);
    };
    el.src = objectUrl;
  });
}

export function recordToMediaItem(
  rec: StoredLocalTrackRecord,
  objectUrl: string
): MediaItem {
  return {
    id: rec.id,
    title: rec.title,
    channel: rec.channel,
    channelInitials: getInitials(rec.channel),
    category: 'musik',
    viewsLabel: formatBytes(rec.sizeBytes),
    publishedLabel: 'Offline Lokal',
    durationSec: rec.durationSec || 180,
    description: rec.albumName
      ? `Disimpan di perangkat Anda (Album: ${rec.albumName}). Dapat diputar penuh tanpa koneksi internet.`
      : 'Berkas media lokal tersimpan di perangkat Anda. Dapat diputar penuh secara offline.',
    sourceType: 'external',
    externalUrl: objectUrl,
    isAudioOnlySource: rec.isAudioOnlySource,
    isOfflineStored: true,
    albumName: rec.albumName,
    fileSizeBytes: rec.sizeBytes,
    visualStyle: 'spectrum_bars',
    palette: ['#13131a', '#ef4444', '#f59e0b'],
  };
}

export async function loadAllOfflineTracks(): Promise<MediaItem[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const records = (req.result as StoredLocalTrackRecord[]) || [];
      records.sort((a, b) => b.addedAt - a.addedAt);
      const items = records.map((rec) => {
        const objectUrl = URL.createObjectURL(rec.blob);
        return recordToMediaItem(rec, objectUrl);
      });
      resolve(items);
    };
    req.onerror = () => reject(req.error || new Error('Gagal membaca penyimpanan lokal'));
  });
}

export async function saveFilesToOfflineStore(
  files: File[],
  albumName?: string
): Promise<MediaItem[]> {
  const validFiles = files.filter((f) => {
    const type = f.type.toLowerCase();
    const ext = f.name.toLowerCase();
    return (
      type.startsWith('audio/') ||
      type.startsWith('video/') ||
      /\.(mp3|m4a|wav|ogg|aac|flac|opus|mp4|webm|mkv)$/i.test(ext)
    );
  });

  if (validFiles.length === 0) return [];

  const prepared: Array<{ record: StoredLocalTrackRecord; objectUrl: string }> = [];
  const cleanAlbum = albumName?.trim() || undefined;

  for (let i = 0; i < validFiles.length; i++) {
    const file = validFiles[i];
    const isAudio =
      file.type.startsWith('audio/') ||
      /\.(mp3|m4a|wav|ogg|aac|flac|opus)$/i.test(file.name);
    const objectUrl = URL.createObjectURL(file);
    const durationSec = await probeMediaDuration(objectUrl, isAudio);
    const { title, artist } = parseTrackFilename(file.name);
    const id = `offline_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`;

    prepared.push({
      record: {
        id,
        title,
        channel: artist,
        albumName: cleanAlbum,
        mimeType: file.type || (isAudio ? 'audio/mpeg' : 'video/mp4'),
        sizeBytes: file.size,
        durationSec,
        isAudioOnlySource: isAudio,
        addedAt: Date.now() + i,
        blob: file,
      },
      objectUrl,
    });
  }

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    for (const item of prepared) {
      store.put(item.record);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Gagal menyimpan file ke perangkat'));
  });

  return prepared.map((p) => recordToMediaItem(p.record, p.objectUrl));
}

export async function deleteOfflineTrack(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Gagal menghapus file offline'));
  });
}

export async function clearAllOfflineTracks(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Gagal mengosongkan penyimpanan offline'));
  });
}
