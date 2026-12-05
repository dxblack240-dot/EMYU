interface YTPlayerInstance {
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  cueVideoById: (videoId: string, startSeconds?: number) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  setPlaybackRate: (rate: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    options: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prevReady) prevReady();
      if (window.YT?.Player) {
        resolve(window.YT);
      }
    };

    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => reject(new Error('Gagal memuat YouTube IFrame API'));
      document.head.appendChild(script);
    }

    const poll = window.setInterval(() => {
      if (window.YT?.Player) {
        clearInterval(poll);
        resolve(window.YT);
      }
    }, 150);

    window.setTimeout(() => {
      clearInterval(poll);
      if (!window.YT?.Player) {
        reject(new Error('Timeout memuat YouTube IFrame API'));
      }
    }, 12000);
  });

  return ytApiPromise;
}

export type YouTubePlaybackState = 'playing' | 'paused' | 'buffering' | 'ended';

export interface YouTubePlayerCallbacks {
  onStateChange: (state: YouTubePlaybackState) => void;
  onError: (code: number) => void;
  onReady?: () => void;
}

export class YouTubePlayerController {
  private player: YTPlayerInstance | null = null;
  private ready = false;
  private pendingVideoId: string | null = null;
  private pendingAutoplay = true;
  private volume = 0.85;
  private muted = false;
  private playbackRate = 1;
  private callbacks: YouTubePlayerCallbacks;

  constructor(callbacks: YouTubePlayerCallbacks) {
    this.callbacks = callbacks;
  }

  public async mount(host: HTMLElement, initialVideoId?: string) {
    if (this.player) return;
    if (initialVideoId) {
      this.pendingVideoId = initialVideoId;
    }

    const YT = await loadYouTubeIframeApi();
    if (this.player) return;

    // YT.Player replaces the target element with an <iframe>, so wrap inside a child div
    host.innerHTML = '';
    const slot = document.createElement('div');
    slot.style.width = '100%';
    slot.style.height = '100%';
    host.appendChild(slot);

    const startId = this.pendingVideoId || initialVideoId;

    this.player = new YT.Player(slot, {
      width: '100%',
      height: '100%',
      videoId: startId || undefined,
      playerVars: {
        autoplay: this.pendingAutoplay ? 1 : 0,
        controls: 1,
        enablejsapi: 1,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
        origin: window.location.origin,
      },
      events: {
        onReady: () => {
          this.ready = true;
          this.applyAudioSettings();
          try {
            this.player?.setPlaybackRate(this.playbackRate);
          } catch {
            // ignore
          }
          if (this.pendingVideoId && this.pendingVideoId !== startId) {
            this.loadVideo(this.pendingVideoId, this.pendingAutoplay);
          } else if (startId && this.pendingAutoplay) {
            this.player?.playVideo();
          }
          this.callbacks.onReady?.();
        },
        onStateChange: (e) => {
          const st = e.data;
          if (st === YT.PlayerState.PLAYING) {
            this.callbacks.onStateChange('playing');
          } else if (st === YT.PlayerState.PAUSED) {
            this.callbacks.onStateChange('paused');
          } else if (st === YT.PlayerState.BUFFERING) {
            this.callbacks.onStateChange('buffering');
          } else if (st === YT.PlayerState.ENDED) {
            this.callbacks.onStateChange('ended');
          }
        },
        onError: (e) => {
          this.callbacks.onError(e.data);
        },
      },
    });
  }

  public loadVideo(videoId: string, autoplay = true) {
    this.pendingVideoId = videoId;
    this.pendingAutoplay = autoplay;
    if (!this.player || !this.ready) return;

    if (autoplay) {
      this.player.loadVideoById(videoId, 0);
    } else {
      this.player.cueVideoById(videoId, 0);
    }
    this.applyAudioSettings();
  }

  public play() {
    if (!this.player || !this.ready) return;
    this.player.playVideo();
  }

  public pause() {
    if (!this.player || !this.ready) return;
    this.player.pauseVideo();
  }

  public seekTo(seconds: number) {
    if (!this.player || !this.ready) return;
    this.player.seekTo(seconds, true);
  }

  public setVolume(vol01: number, muted: boolean) {
    this.volume = vol01;
    this.muted = muted;
    this.applyAudioSettings();
  }

  private applyAudioSettings() {
    if (!this.player || !this.ready) return;
    try {
      this.player.setVolume(Math.round(Math.max(0, Math.min(1, this.volume)) * 100));
      if (this.muted || this.volume === 0) {
        this.player.mute();
      } else {
        this.player.unMute();
      }
    } catch {
      // ignore
    }
  }

  public setPlaybackRate(rate: number) {
    this.playbackRate = rate;
    if (!this.player || !this.ready) return;
    try {
      this.player.setPlaybackRate(rate);
    } catch {
      // ignore
    }
  }

  public getCurrentTime(): number {
    if (!this.player || !this.ready) return 0;
    try {
      return this.player.getCurrentTime() || 0;
    } catch {
      return 0;
    }
  }

  public getDuration(): number {
    if (!this.player || !this.ready) return 0;
    try {
      return this.player.getDuration() || 0;
    } catch {
      return 0;
    }
  }

  public destroy() {
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        // ignore
      }
      this.player = null;
      this.ready = false;
    }
  }
}
