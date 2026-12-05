import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const CACHE_TTL_MS = 5 * 60 * 1000;

export interface YouTubeApiItem {
  id: string;
  youtubeId: string;
  title: string;
  channel: string;
  channelInitials: string;
  channelAvatarUrl?: string;
  thumbnailUrl: string;
  category: 'musik' | 'lofi' | 'akustik' | 'alam' | 'podcast';
  viewsLabel: string;
  publishedLabel: string;
  durationSec: number;
  description: string;
  playableInEmbed?: boolean;
}

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const searchCache = new Map<string, CacheEntry<YouTubeApiItem[]>>();
const videoCache = new Map<
  string,
  CacheEntry<{ item: YouTubeApiItem; related: YouTubeApiItem[] }>
>();

const CATEGORY_QUERIES: Record<string, string> = {
  semua: 'trending musik video indonesia',
  musik: 'lagu pop indonesia hits terbaru official music video',
  lofi: 'lofi hip hop chill beats study music',
  akustik: 'akustik indonesia santai gitar cover',
  alam: 'suara alam hujan pantai 4k relaksasi',
  podcast: 'podcast indonesia edukasi inspirasi',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'YT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function parseDurationText(text?: string): number {
  if (!text) return 210;
  // YouTube Indonesia often formats durations with dots or colons like "1.32.56" or "4:15"
  const clean = text.trim().replace(/\./g, ':');
  const parts = clean.split(':').map((n) => Number.parseInt(n, 10));
  if (parts.some((p) => Number.isNaN(p))) return 210;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 1) return parts[0];
  return 210;
}

function formatViewsCount(countStr?: string): string {
  const num = Number.parseInt(countStr || '', 10);
  if (Number.isNaN(num) || num <= 0) return 'Video YouTube';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace('.', ',')} jt x ditonton`;
  if (num >= 1_000) return `${Math.round(num / 1_000)} rb x ditonton`;
  return `${num} x ditonton`;
}

function sanitizeHttpsUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function extractBalancedJson(html: string, marker: string): Record<string, unknown> | null {
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  const start = html.indexOf('{', idx + marker.length);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start, i + 1)) as Record<string, unknown>;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function inferCategory(
  title: string,
  hint?: string
): 'musik' | 'lofi' | 'akustik' | 'alam' | 'podcast' {
  if (
    hint === 'musik' ||
    hint === 'lofi' ||
    hint === 'akustik' ||
    hint === 'alam' ||
    hint === 'podcast'
  ) {
    return hint;
  }
  const lower = title.toLowerCase();
  if (lower.includes('lofi') || lower.includes('chill') || lower.includes('study')) return 'lofi';
  if (lower.includes('akustik') || lower.includes('acoustic') || lower.includes('gitar')) {
    return 'akustik';
  }
  if (
    lower.includes('hujan') ||
    lower.includes('alam') ||
    lower.includes('pantai') ||
    lower.includes('ombak') ||
    lower.includes('relaksasi')
  ) {
    return 'alam';
  }
  if (lower.includes('podcast') || lower.includes('talk') || lower.includes('diskusi')) {
    return 'podcast';
  }
  return 'musik';
}

function extractYouTubeIdFromText(input: string): string | null {
  const trimmed = input.trim();
  if (YOUTUBE_ID_REGEX.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();
    if (
      host === 'youtu.be' ||
      host.endsWith('.youtu.be') ||
      host === 'youtube.com' ||
      host.endsWith('.youtube.com')
    ) {
      if (host.includes('youtu.be')) {
        const id = url.pathname.replace(/^\//, '').split('/')[0];
        return YOUTUBE_ID_REGEX.test(id) ? id : null;
      }
      const vParam = url.searchParams.get('v');
      if (vParam && YOUTUBE_ID_REGEX.test(vParam)) return vParam;
      const segs = url.pathname.split('/').filter(Boolean);
      if (segs.length >= 2 && ['shorts', 'embed', 'live'].includes(segs[0])) {
        return YOUTUBE_ID_REGEX.test(segs[1]) ? segs[1] : null;
      }
    }
  } catch {
    // not a URL
  }
  return null;
}

async function fetchYouTubeSearch(
  query: string,
  categoryHint?: string
): Promise<YouTubeApiItem[]> {
  const cacheKey = `${categoryHint || 'search'}::${query.toLowerCase()}`;
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  // Optional official YouTube Data API v3 when YOUTUBE_API_KEY is configured in Secrets
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (apiKey) {
    try {
      const apiUrl = new URL('https://www.googleapis.com/youtube/v3/search');
      apiUrl.searchParams.set('part', 'snippet');
      apiUrl.searchParams.set('type', 'video');
      apiUrl.searchParams.set('videoEmbeddable', 'true');
      apiUrl.searchParams.set('regionCode', 'ID');
      apiUrl.searchParams.set('maxResults', '18');
      apiUrl.searchParams.set('q', query);
      apiUrl.searchParams.set('key', apiKey);

      const apiRes = await fetch(apiUrl.toString(), { signal: AbortSignal.timeout(8000) });
      if (apiRes.ok) {
        const json = (await apiRes.json()) as {
          items?: Array<{
            id?: { videoId?: string };
            snippet?: {
              title?: string;
              channelTitle?: string;
              description?: string;
              publishedAt?: string;
              thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
            };
          }>;
        };
        const mapped: YouTubeApiItem[] = [];
        for (const entry of json.items || []) {
          const vid = entry.id?.videoId;
          if (!vid || !YOUTUBE_ID_REGEX.test(vid)) continue;
          const title = entry.snippet?.title || 'Video YouTube';
          const channel = entry.snippet?.channelTitle || 'YouTube';
          mapped.push({
            id: `yt_${vid}`,
            youtubeId: vid,
            title,
            channel,
            channelInitials: getInitials(channel),
            thumbnailUrl:
              sanitizeHttpsUrl(
                entry.snippet?.thumbnails?.high?.url || entry.snippet?.thumbnails?.medium?.url
              ) || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
            category: inferCategory(title, categoryHint),
            viewsLabel: 'YouTube',
            publishedLabel: entry.snippet?.publishedAt
              ? new Date(entry.snippet.publishedAt).toLocaleDateString('id-ID')
              : 'Baru',
            durationSec: 210,
            description: entry.snippet?.description || `Tonton atau putar latar "${title}" dari YouTube.`,
            playableInEmbed: true,
          });
        }
        if (mapped.length > 0) {
          searchCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: mapped });
          return mapped;
        }
      }
    } catch {
      // Fall through to public YouTube web search
    }
  }

  const searchUrl = new URL('https://www.youtube.com/results');
  searchUrl.searchParams.set('search_query', query);
  searchUrl.searchParams.set('hl', 'id');
  searchUrl.searchParams.set('gl', 'ID');

  const response = await fetch(searchUrl.toString(), {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
      'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
    },
    signal: AbortSignal.timeout(9000),
  });

  if (!response.ok) {
    throw new Error(`YouTube HTTP ${response.status}`);
  }

  const html = await response.text();
  const initialData = extractBalancedJson(html, 'var ytInitialData =');
  if (!initialData) {
    return [];
  }

  const sections =
    (initialData as {
      contents?: {
        twoColumnSearchResultsRenderer?: {
          primaryContents?: {
            sectionListRenderer?: { contents?: Array<Record<string, unknown>> };
          };
        };
      };
    }).contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];

  const items: YouTubeApiItem[] = [];
  const seen = new Set<string>();

  for (const section of sections) {
    const list =
      (section as { itemSectionRenderer?: { contents?: Array<Record<string, unknown>> } })
        .itemSectionRenderer?.contents || [];
    for (const entry of list) {
      const v = (entry as { videoRenderer?: Record<string, unknown> }).videoRenderer as
        | {
            videoId?: string;
            title?: { runs?: Array<{ text?: string }> };
            ownerText?: { runs?: Array<{ text?: string }> };
            lengthText?: { simpleText?: string };
            shortViewCountText?: { simpleText?: string };
            publishedTimeText?: { simpleText?: string };
            thumbnail?: { thumbnails?: Array<{ url?: string }> };
            channelThumbnailSupportedRenderers?: {
              channelThumbnailWithLinkRenderer?: {
                thumbnail?: { thumbnails?: Array<{ url?: string }> };
              };
            };
            detailedMetadataSnippets?: Array<{
              snippetText?: { runs?: Array<{ text?: string }> };
            }>;
          }
        | undefined;

      if (!v || !v.videoId || !YOUTUBE_ID_REGEX.test(v.videoId) || seen.has(v.videoId)) {
        continue;
      }
      seen.add(v.videoId);

      const title = (v.title?.runs || []).map((r) => r.text || '').join('').trim();
      const channel = (v.ownerText?.runs?.[0]?.text || 'YouTube').trim();
      const durationSec = parseDurationText(v.lengthText?.simpleText);
      const rawThumb = v.thumbnail?.thumbnails?.slice(-1)[0]?.url;
      const rawAvatar =
        v.channelThumbnailSupportedRenderers?.channelThumbnailWithLinkRenderer?.thumbnail
          ?.thumbnails?.[0]?.url;
      const snippet = (v.detailedMetadataSnippets?.[0]?.snippetText?.runs || [])
        .map((r) => r.text || '')
        .join('')
        .trim();

      items.push({
        id: `yt_${v.videoId}`,
        youtubeId: v.videoId,
        title: title || 'Video YouTube',
        channel,
        channelInitials: getInitials(channel),
        channelAvatarUrl: sanitizeHttpsUrl(rawAvatar),
        thumbnailUrl:
          sanitizeHttpsUrl(rawThumb) || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
        category: inferCategory(title, categoryHint),
        viewsLabel: v.shortViewCountText?.simpleText || 'YouTube',
        publishedLabel: v.publishedTimeText?.simpleText || 'YouTube',
        durationSec,
        description:
          snippet || `Diputar langsung dari database YouTube (${channel}) dengan dukungan mode audio latar.`,
        playableInEmbed: true,
      });

      if (items.length >= 20) break;
    }
    if (items.length >= 20) break;
  }

  searchCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: items });
  return items;
}

async function fetchYouTubeVideoDetails(
  videoId: string
): Promise<{ item: YouTubeApiItem; related: YouTubeApiItem[] }> {
  const cached = videoCache.get(videoId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const watchUrl = new URL('https://www.youtube.com/watch');
  watchUrl.searchParams.set('v', videoId);
  watchUrl.searchParams.set('hl', 'id');
  watchUrl.searchParams.set('gl', 'ID');

  const response = await fetch(watchUrl.toString(), {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
      'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
    },
    signal: AbortSignal.timeout(9000),
  });

  if (!response.ok) {
    throw new Error(`YouTube watch HTTP ${response.status}`);
  }

  const html = await response.text();
  const playerData = extractBalancedJson(html, 'ytInitialPlayerResponse =') as {
    playabilityStatus?: { playableInEmbed?: boolean; status?: string };
    videoDetails?: {
      videoId?: string;
      title?: string;
      author?: string;
      lengthSeconds?: string;
      shortDescription?: string;
      viewCount?: string;
    };
  } | null;

  const details = playerData?.videoDetails;
  const title = details?.title || 'Video YouTube';
  const channel = details?.author || 'YouTube';
  const durationSec = Number.parseInt(details?.lengthSeconds || '210', 10) || 210;

  const mainItem: YouTubeApiItem = {
    id: `yt_${videoId}`,
    youtubeId: videoId,
    title,
    channel,
    channelInitials: getInitials(channel),
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    category: inferCategory(title),
    viewsLabel: formatViewsCount(details?.viewCount),
    publishedLabel: 'YouTube',
    durationSec,
    description:
      details?.shortDescription?.slice(0, 600) ||
      `Video YouTube oleh ${channel}. Putar sebagai video penuh atau beralih ke Mode Musik Latar.`,
    playableInEmbed: playerData?.playabilityStatus?.playableInEmbed !== false,
  };

  const initialData = extractBalancedJson(html, 'var ytInitialData =') as {
    contents?: {
      twoColumnWatchNextResults?: {
        secondaryResults?: {
          secondaryResults?: { results?: Array<Record<string, unknown>> };
        };
      };
    };
  } | null;

  const rawSec =
    initialData?.contents?.twoColumnWatchNextResults?.secondaryResults?.secondaryResults?.results ||
    [];
  const flattened = rawSec.flatMap(
    (r) =>
      (r as { itemSectionRenderer?: { contents?: Array<Record<string, unknown>> } })
        .itemSectionRenderer?.contents || [r]
  );

  const related: YouTubeApiItem[] = [];
  const seen = new Set<string>([videoId]);

  for (const entry of flattened) {
    const compact = (entry as { compactVideoRenderer?: Record<string, unknown> })
      .compactVideoRenderer as
      | {
          videoId?: string;
          title?: { simpleText?: string };
          longBylineText?: { runs?: Array<{ text?: string }> };
          lengthText?: { simpleText?: string };
          shortViewCountText?: { simpleText?: string };
          publishedTimeText?: { simpleText?: string };
          thumbnail?: { thumbnails?: Array<{ url?: string }> };
        }
      | undefined;

    if (compact?.videoId && YOUTUBE_ID_REGEX.test(compact.videoId) && !seen.has(compact.videoId)) {
      seen.add(compact.videoId);
      const rTitle = compact.title?.simpleText || 'Video Terkait';
      const rChannel = compact.longBylineText?.runs?.[0]?.text || 'YouTube';
      related.push({
        id: `yt_${compact.videoId}`,
        youtubeId: compact.videoId,
        title: rTitle,
        channel: rChannel,
        channelInitials: getInitials(rChannel),
        thumbnailUrl:
          sanitizeHttpsUrl(compact.thumbnail?.thumbnails?.slice(-1)[0]?.url) ||
          `https://i.ytimg.com/vi/${compact.videoId}/hqdefault.jpg`,
        category: inferCategory(rTitle),
        viewsLabel: compact.shortViewCountText?.simpleText || 'YouTube',
        publishedLabel: compact.publishedTimeText?.simpleText || 'Rekomendasi',
        durationSec: parseDurationText(compact.lengthText?.simpleText),
        description: `Video terkait YouTube dari ${rChannel}.`,
        playableInEmbed: true,
      });
    }

    const lockup = (entry as { lockupViewModel?: Record<string, unknown> }).lockupViewModel as
      | {
          contentId?: string;
          contentImage?: {
            thumbnailViewModel?: {
              image?: { sources?: Array<{ url?: string }> };
              overlays?: Array<{
                thumbnailBottomOverlayViewModel?: {
                  badges?: Array<{ thumbnailBadgeViewModel?: { text?: string } }>;
                };
              }>;
            };
          };
          metadata?: {
            lockupMetadataViewModel?: {
              title?: { content?: string };
              metadata?: {
                contentMetadataViewModel?: {
                  metadataRows?: Array<{
                    metadataParts?: Array<{ text?: { content?: string } }>;
                  }>;
                };
              };
            };
          };
        }
      | undefined;

    if (lockup?.contentId && YOUTUBE_ID_REGEX.test(lockup.contentId) && !seen.has(lockup.contentId)) {
      seen.add(lockup.contentId);
      const rTitle = lockup.metadata?.lockupMetadataViewModel?.title?.content || 'Video Terkait';
      const rows =
        lockup.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel
          ?.metadataRows || [];
      const rChannel = rows[0]?.metadataParts?.[0]?.text?.content || 'YouTube';
      const rViews = rows[1]?.metadataParts?.[0]?.text?.content || 'YouTube';
      const rPub = rows[1]?.metadataParts?.[1]?.text?.content || 'Rekomendasi';
      const durText =
        lockup.contentImage?.thumbnailViewModel?.overlays?.[0]?.thumbnailBottomOverlayViewModel
          ?.badges?.[0]?.thumbnailBadgeViewModel?.text;
      const thumbSrc = lockup.contentImage?.thumbnailViewModel?.image?.sources?.slice(-1)[0]?.url;

      related.push({
        id: `yt_${lockup.contentId}`,
        youtubeId: lockup.contentId,
        title: rTitle,
        channel: rChannel,
        channelInitials: getInitials(rChannel),
        thumbnailUrl:
          sanitizeHttpsUrl(thumbSrc) || `https://i.ytimg.com/vi/${lockup.contentId}/hqdefault.jpg`,
        category: inferCategory(rTitle),
        viewsLabel: rViews,
        publishedLabel: rPub,
        durationSec: parseDurationText(durText),
        description: `Video terkait YouTube dari ${rChannel}.`,
        playableInEmbed: true,
      });
    }

    if (related.length >= 12) break;
  }

  const result = { item: mainItem, related };
  videoCache.set(videoId, { expiresAt: Date.now() + CACHE_TTL_MS, data: result });
  return result;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Feed by category from real YouTube catalog
  app.get('/api/youtube/feed', async (req: Request, res: Response) => {
    const rawCat = String(req.query.category || 'semua').toLowerCase();
    const category = rawCat in CATEGORY_QUERIES ? rawCat : 'semua';
    const query = CATEGORY_QUERIES[category];
    try {
      const items = await fetchYouTubeSearch(query, category === 'semua' ? undefined : category);
      res.json({ items, source: 'youtube', category });
    } catch (err) {
      res.status(502).json({
        items: [],
        error: err instanceof Error ? err.message : 'Gagal memuat feed YouTube',
      });
    }
  });

  // Live YouTube search or direct YouTube URL lookup
  app.get('/api/youtube/search', async (req: Request, res: Response) => {
    const rawQ = String(req.query.q || '').trim().slice(0, 140);
    if (!rawQ) {
      res.json({ items: [] });
      return;
    }

    try {
      const directId = extractYouTubeIdFromText(rawQ);
      if (directId) {
        const { item, related } = await fetchYouTubeVideoDetails(directId);
        res.json({ items: [item, ...related], directMatch: item });
        return;
      }

      const items = await fetchYouTubeSearch(rawQ);
      res.json({ items });
    } catch (err) {
      res.status(502).json({
        items: [],
        error: err instanceof Error ? err.message : 'Pencarian YouTube gagal',
      });
    }
  });

  // Specific YouTube video details + real related videos
  app.get('/api/youtube/video/:id', async (req: Request, res: Response) => {
    const rawId = String(req.params.id || '').trim();
    if (!YOUTUBE_ID_REGEX.test(rawId)) {
      res.status(400).json({ error: 'ID video YouTube tidak valid' });
      return;
    }

    try {
      const details = await fetchYouTubeVideoDetails(rawId);
      res.json(details);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal memuat detail video YouTube',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EMYU server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EMYU server:', err);
  process.exit(1);
});
