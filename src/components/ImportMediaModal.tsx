import React, { useState } from 'react';
import { FileAudio, Link as LinkIcon, Upload, X } from 'lucide-react';
import type { CategoryId, MediaItem } from '../types/media';

interface ImportMediaModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (item: MediaItem, autoPlayAudioOnly: boolean) => void;
  onImportLocalFiles: (files: File[], albumName: string, autoPlayAudioOnly: boolean) => void;
}

export const ImportMediaModal: React.FC<ImportMediaModalProps> = ({
  open,
  onClose,
  onImport,
  onImportLocalFiles,
}) => {
  const [tab, setTab] = useState<'file' | 'url'>('file');
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [albumInput, setAlbumInput] = useState('');
  const [channelInput, setChannelInput] = useState('Koleksi Pribadi');
  const [category, setCategory] = useState<Exclude<CategoryId, 'semua'>>('musik');
  const [audioOnly, setAudioOnly] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [loadingUrl, setLoadingUrl] = useState(false);

  if (!open) return null;

  const extractYouTubeId = (raw: string): string | null => {
    try {
      const parsed = new URL(raw);
      const host = parsed.hostname.toLowerCase();
      if (host.includes('youtu.be')) {
        const seg = parsed.pathname.replace(/^\//, '').split('/')[0];
        return /^[A-Za-z0-9_-]{11}$/.test(seg) ? seg : null;
      }
      if (host.includes('youtube.com')) {
        const v = parsed.searchParams.get('v');
        if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
        const segs = parsed.pathname.split('/').filter(Boolean);
        if (segs.length >= 2 && ['shorts', 'embed', 'live'].includes(segs[0])) {
          return /^[A-Za-z0-9_-]{11}$/.test(segs[1]) ? segs[1] : null;
        }
      }
    } catch {
      return null;
    }
    return null;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    onImportLocalFiles(Array.from(fileList), albumInput.trim(), audioOnly);
    setAlbumInput('');
    onClose();
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setErrorMsg('Masukkan tautan YouTube atau file media (.mp4, .webm, .mp3).');
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        setErrorMsg('Tautan harus menggunakan protokol http atau https.');
        return;
      }
    } catch {
      setErrorMsg('Format URL tidak valid.');
      return;
    }

    const ytId = extractYouTubeId(trimmed);
    if (ytId) {
      setLoadingUrl(true);
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/youtube/video/${ytId}`);
        if (res.ok) {
          const data = (await res.json()) as { item?: MediaItem };
          if (data.item) {
            onImport({ ...data.item, sourceType: 'youtube' }, audioOnly);
            setLoadingUrl(false);
            onClose();
            return;
          }
        }
      } catch {
        // Fallback minimal YouTube item
      }
      setLoadingUrl(false);
      onImport(
        {
          id: `yt_${ytId}`,
          youtubeId: ytId,
          title: titleInput.trim() || 'Video YouTube',
          channel: channelInput.trim() || 'YouTube',
          channelInitials: 'YT',
          thumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
          category,
          viewsLabel: 'YouTube',
          publishedLabel: 'Baru ditambahkan',
          durationSec: 210,
          description: `Video YouTube (${trimmed})`,
          sourceType: 'youtube',
          playableInEmbed: true,
        },
        audioOnly
      );
      onClose();
      return;
    }

    const isAudioUrl = /\.(mp3|m4a|wav|ogg|aac)(\?|$)/i.test(trimmed);
    const item: MediaItem = {
      id: `url_${Date.now()}`,
      title: titleInput.trim() || 'Tautan Media Kustom',
      channel: channelInput.trim() || 'Stream Langsung',
      channelInitials: 'ST',
      category,
      viewsLabel: 'Stream URL',
      publishedLabel: 'Baru saja',
      durationSec: 180,
      description: `Sumber media langsung: ${trimmed}`,
      sourceType: 'external',
      externalUrl: trimmed,
      isAudioOnlySource: isAudioUrl,
      visualStyle: 'sunset_waves',
      palette: ['#131318', '#ef4444', '#fb923c'],
      bpm: 95,
      rootMidi: 60,
      chordProgression: [[0, 4, 7]],
    };

    setErrorMsg(null);
    onImport(item, isAudioUrl || audioOnly);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#18181c] border border-[#2a2a33] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#232329] flex items-center justify-between">
          <h2 className="font-display font-bold text-base text-[#f4f4f6]">
            Impor Video atau Musik ke EMYU
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-[#232329] text-[#a1a1aa] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0f0f12]">
            <button
              type="button"
              onClick={() => setTab('file')}
              className={`min-h-[40px] rounded-md text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                tab === 'file' ? 'bg-[#232329] text-white' : 'text-[#a1a1aa] hover:text-white'
              }`}
            >
              <Upload className="w-4 h-4" />
              Pilih File Perangkat
            </button>
            <button
              type="button"
              onClick={() => setTab('url')}
              className={`min-h-[40px] rounded-md text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                tab === 'url' ? 'bg-[#232329] text-white' : 'text-[#a1a1aa] hover:text-white'
              }`}
            >
              <LinkIcon className="w-4 h-4" />
              URL YouTube / Media
            </button>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[#d4d4d8] cursor-pointer">
            <input
              type="checkbox"
              checked={audioOnly}
              onChange={(e) => setAudioOnly(e.target.checked)}
              className="w-4 h-4 accent-[#ef4444]"
            />
            Langsung putar sebagai Audio Latar Belakang (hemat layar)
          </label>

          {tab === 'file' ? (
            <div className="flex flex-col gap-3">
              <div>
                <label className="block text-xs text-[#a1a1aa] mb-1">
                  Nama Album (opsional)
                </label>
                <input
                  type="text"
                  value={albumInput}
                  onChange={(e) => setAlbumInput(e.target.value)}
                  placeholder="Contoh: Musik Offline Perjalanan"
                  className="w-full h-10 px-3 rounded-lg bg-[#0f0f12] border border-[#2a2a33] text-sm text-[#f4f4f6] focus:outline-none focus:border-[#ef4444]"
                />
              </div>
              <label className="border border-dashed border-[#383844] hover:border-[#ef4444] rounded-xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer bg-[#121216] transition-colors text-center">
                <FileAudio className="w-8 h-8 text-[#ef4444]" />
                <span className="text-sm font-medium text-[#f4f4f6]">
                  Ketuk untuk memilih File Audio/Video (MP3, M4A, WAV, MP4)
                </span>
                <span className="text-xs text-[#a1a1aa]">
                  Bisa pilih banyak file sekaligus — disimpan lokal untuk pemutaran offline
                </span>
                <input
                  type="file"
                  multiple
                  accept="audio/*,video/*,.mp3,.m4a,.wav,.ogg,.aac,.flac,.mp4,.webm"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>
          ) : (
            <form onSubmit={handleUrlSubmit} className="flex flex-col gap-3">
              <div>
                <label className="block text-xs text-[#a1a1aa] mb-1">
                  Judul (opsional untuk tautan YouTube)
                </label>
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Contoh: Live Akustik Malam Minggu"
                  className="w-full h-11 px-3 rounded-lg bg-[#0f0f12] border border-[#2a2a33] text-sm text-[#f4f4f6] focus:outline-none focus:border-[#ef4444]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs text-[#a1a1aa] mb-1">Channel / Artis</label>
                  <input
                    type="text"
                    value={channelInput}
                    onChange={(e) => setChannelInput(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg bg-[#0f0f12] border border-[#2a2a33] text-sm text-[#f4f4f6] focus:outline-none focus:border-[#ef4444]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#a1a1aa] mb-1">Kategori</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Exclude<CategoryId, 'semua'>)}
                    className="w-full h-11 px-3 rounded-lg bg-[#0f0f12] border border-[#2a2a33] text-sm text-[#f4f4f6] focus:outline-none focus:border-[#ef4444]"
                  >
                    <option value="musik">Musik</option>
                    <option value="lofi">Lofi &amp; Fokus</option>
                    <option value="akustik">Akustik</option>
                    <option value="alam">Alam</option>
                    <option value="podcast">Podcast</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#a1a1aa] mb-1">
                  Tautan YouTube atau URL Stream MP4 / MP3
                </label>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full h-11 px-3 rounded-lg bg-[#0f0f12] border border-[#2a2a33] text-sm text-[#f4f4f6] focus:outline-none focus:border-[#ef4444]"
                />
              </div>
              {errorMsg && <p className="text-xs text-[#f87171]">{errorMsg}</p>}
              <button
                type="submit"
                disabled={loadingUrl}
                className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#ef4444] hover:bg-[#dc2626] disabled:opacity-60 text-white text-sm font-medium"
              >
                {loadingUrl ? 'Mengambil Info YouTube...' : 'Tambahkan & Putar'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
