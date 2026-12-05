import type { MediaItem } from '../types/media';

const thumbCache = new Map<string, string>();

export function getThumbnailDataUrl(item: MediaItem): string {
  if (item.thumbnailUrl && item.thumbnailUrl.startsWith('https://')) {
    return item.thumbnailUrl;
  }

  const cached = thumbCache.get(item.id);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const [bg, c1, c2] = item.palette ?? ['#18181c', '#ef4444', '#f59e0b'];
  const rootMidi = item.rootMidi ?? 60;
  const grad = ctx.createLinearGradient(0, 0, 640, 360);
  grad.addColorStop(0, bg);
  grad.addColorStop(0.55, c1 + '55');
  grad.addColorStop(1, c2 + '40');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, 360);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 360);

  // Decorative horizon / waveform lines based on style
  ctx.save();
  if (item.visualStyle === 'spectrum_bars' || item.visualStyle === 'podcast_studio') {
    for (let i = 0; i < 36; i++) {
      const h = 36 + Math.abs(Math.sin(i * 0.45 + rootMidi)) * 165;
      ctx.fillStyle = i % 2 === 0 ? c1 : c2;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(46 + i * 15, 290 - h, 9, h);
    }
  } else if (item.visualStyle === 'sunset_waves' || item.visualStyle === 'ocean_drift') {
    ctx.beginPath();
    ctx.arc(460, 145, 76, 0, Math.PI * 2);
    ctx.fillStyle = c2;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    for (let w = 0; w < 4; w++) {
      ctx.beginPath();
      ctx.moveTo(0, 220 + w * 32);
      for (let x = 0; x <= 640; x += 24) {
        const y = 220 + w * 32 + Math.sin(x * 0.02 + w) * 14;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(640, 360);
      ctx.lineTo(0, 360);
      ctx.closePath();
      ctx.fillStyle = w % 2 === 0 ? c1 : bg;
      ctx.globalAlpha = 0.55;
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.strokeStyle = i % 2 === 0 ? c1 : c2;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.65;
      for (let x = 0; x <= 640; x += 16) {
        const y = 180 + Math.sin(x * 0.018 + i * 1.1) * (35 + i * 12);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();

  const url = canvas.toDataURL('image/jpeg', 0.85);
  thumbCache.set(item.id, url);
  return url;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Generates real live audio via Web Audio API + animated 16:9 canvas stream
 * so catalog tracks work cleanly offline/hermetically AND keep playing in background mode.
 */
export class ProceduralPlayerEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private destNode: MediaStreamAudioDestinationNode | null = null;
  private rainNoiseNode: AudioBufferSourceNode | null = null;
  private canvas: HTMLCanvasElement;
  private canvasCtx: CanvasRenderingContext2D;
  private stream: MediaStream | null = null;

  private activeItem: MediaItem | null = null;
  private playing = false;
  private pausedAtSec = 0;
  private startPerfMs = 0;
  private playbackRate = 1;
  private volume = 0.85;
  private muted = false;

  private stepTimer: number | null = null;
  private animRaf = 0;
  private stepIndex = 0;
  private analyserData = new Array(28).fill(0.25);

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 960;
    this.canvas.height = 540;
    this.canvasCtx = this.canvas.getContext('2d')!;
  }

  private ensureAudioContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      // Route both to hardware speakers (for guaranteed background playback) AND stream destination
      this.masterGain.connect(this.ctx.destination);
      this.destNode = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.destNode);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getCanvasElement(): HTMLCanvasElement {
    return this.canvas;
  }

  public getCaptureStream(): MediaStream {
    this.ensureAudioContext();
    if (!this.stream) {
      const videoTrack = this.canvas.captureStream(24).getVideoTracks()[0];
      const audioTrack = this.destNode!.stream.getAudioTracks()[0];
      this.stream = new MediaStream(audioTrack ? [videoTrack, audioTrack] : [videoTrack]);
    }
    return this.stream;
  }

  public load(item: MediaItem, startTime = 0) {
    this.activeItem = item;
    this.pausedAtSec = startTime;
    this.stepIndex = 0;
    this.drawFrame(0);
  }

  public play() {
    if (!this.activeItem) return;
    this.ensureAudioContext();
    if (this.playing) return;
    this.playing = true;
    this.startPerfMs = performance.now();
    this.startMusicSequencer();
    this.startVisualLoop();
  }

  public pause() {
    if (!this.playing) return;
    this.pausedAtSec = this.getCurrentTime();
    this.playing = false;
    this.stopMusicSequencer();
    cancelAnimationFrame(this.animRaf);
  }

  public seek(sec: number) {
    if (!this.activeItem) return;
    this.pausedAtSec = Math.max(0, Math.min(this.activeItem.durationSec, sec));
    this.startPerfMs = performance.now();
  }

  public getCurrentTime(): number {
    if (!this.activeItem) return 0;
    if (!this.playing) return this.pausedAtSec;
    const elapsed = ((performance.now() - this.startPerfMs) / 1000) * this.playbackRate;
    return Math.min(this.activeItem.durationSec, this.pausedAtSec + elapsed);
  }

  public setVolume(vol: number, muted: boolean) {
    this.volume = vol;
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : vol, this.ctx.currentTime, 0.04);
    }
  }

  public setPlaybackRate(rate: number) {
    if (this.playing) {
      this.pausedAtSec = this.getCurrentTime();
      this.startPerfMs = performance.now();
    }
    this.playbackRate = rate;
    if (this.playing) {
      this.stopMusicSequencer();
      this.startMusicSequencer();
    }
  }

  private startMusicSequencer() {
    this.stopMusicSequencer();
    if (!this.activeItem) return;
    const item = this.activeItem;
    const bpm = item.bpm ?? 90;
    const progression =
      item.chordProgression && item.chordProgression.length > 0
        ? item.chordProgression
        : [[0, 4, 7]];
    const rootMidi = item.rootMidi ?? 60;
    const stepMs = ((60 / bpm) * 1000) / 2 / this.playbackRate;

    // Optional soft rain/ocean bed
    if (item.ambientRain && this.ctx && this.masterGain) {
      this.startRainBed();
    }

    const triggerStep = () => {
      if (!this.playing || !this.activeItem || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const chordIdx = Math.floor(this.stepIndex / 4) % progression.length;
      const chord = progression[chordIdx];

      // Pad chord on beat 0 of bar
      if (this.stepIndex % 4 === 0) {
        chord.forEach((interval) => {
          this.playSynthNote(
            midiToFreq(rootMidi + interval),
            now,
            (stepMs / 1000) * 3.8,
            item.category === 'akustik' ? 'triangle' : 'sine',
            0.055
          );
        });
      }

      // Gentle melodic arp / bass pulse
      const arpNote = chord[this.stepIndex % chord.length];
      const octaveBoost = this.stepIndex % 2 === 0 ? 12 : 0;
      this.playSynthNote(
        midiToFreq(rootMidi + arpNote + octaveBoost),
        now,
        (stepMs / 1000) * 1.4,
        item.category === 'musik' ? 'triangle' : 'sine',
        0.045
      );

      // Soft percussion pulse for upbeat / lofi
      if ((item.category === 'musik' || item.category === 'lofi') && this.stepIndex % 2 === 0) {
        this.playSoftPercussion(now, this.stepIndex % 4 === 0);
      }

      // Pulse visual bars
      for (let i = 0; i < this.analyserData.length; i++) {
        this.analyserData[i] = 0.28 + Math.abs(Math.sin(this.stepIndex * 0.7 + i * 0.4)) * 0.7;
      }

      this.stepIndex++;
    };

    triggerStep();
    this.stepTimer = window.setInterval(triggerStep, stepMs);
  }

  private playSynthNote(
    freq: number,
    startTime: number,
    duration: number,
    type: OscillatorType,
    peakGain: number
  ) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(peakGain, startTime + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playSoftPercussion(startTime: number, isKick: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isKick ? 110 : 210, startTime);
    osc.frequency.exponentialRampToValueAtTime(38, startTime + 0.12);
    g.gain.setValueAtTime(isKick ? 0.12 : 0.04, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + 0.15);
  }

  private startRainBed() {
    if (!this.ctx || !this.masterGain || this.rainNoiseNode) return;
    const bufSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.25;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 680;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.08;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start();
    this.rainNoiseNode = noise;
  }

  private stopMusicSequencer() {
    if (this.stepTimer !== null) {
      clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.rainNoiseNode) {
      try {
        this.rainNoiseNode.stop();
        this.rainNoiseNode.disconnect();
      } catch {
        // ignore
      }
      this.rainNoiseNode = null;
    }
  }

  private startVisualLoop() {
    cancelAnimationFrame(this.animRaf);
    const tick = (t: number) => {
      if (!this.playing) return;
      this.drawFrame(t * 0.001);
      this.animRaf = requestAnimationFrame(tick);
    };
    this.animRaf = requestAnimationFrame(tick);
  }

  private drawFrame(timeSec: number) {
    const item = this.activeItem;
    if (!item) return;
    const ctx = this.canvasCtx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const [bg, c1, c2] = item.palette ?? ['#18181c', '#ef4444', '#f59e0b'];

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const grad = ctx.createRadialGradient(w * 0.5, h * 0.42, 40, w * 0.5, h * 0.5, w * 0.72);
    grad.addColorStop(0, c1 + '55');
    grad.addColorStop(0.6, c2 + '22');
    grad.addColorStop(1, bg);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (item.visualStyle === 'sunset_waves' || item.visualStyle === 'ocean_drift' || item.visualStyle === 'mountain_dawn') {
      // Glowing sun / horizon
      const sunY = h * 0.4 + Math.sin(timeSec * 0.4) * 14;
      ctx.beginPath();
      ctx.arc(w * 0.5, sunY, 92, 0, Math.PI * 2);
      ctx.fillStyle = c2 + 'dd';
      ctx.fill();

      for (let layer = 0; layer < 4; layer++) {
        ctx.beginPath();
        const baseY = h * (0.58 + layer * 0.09);
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= w; x += 24) {
          const y = baseY + Math.sin(x * 0.012 + timeSec * (0.8 + layer * 0.25) + layer) * (18 + layer * 4);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fillStyle = layer % 2 === 0 ? c1 + '88' : bg + 'ee';
        ctx.fill();
      }
    } else if (item.visualStyle === 'rain_loft') {
      // Animated diagonal rain streaks & warm window glow
      ctx.strokeStyle = c2 + '66';
      ctx.lineWidth = 2;
      for (let i = 0; i < 65; i++) {
        const rx = ((i * 97 + timeSec * 140) % (w + 100)) - 50;
        const ry = ((i * 61 + timeSec * 380) % (h + 80)) - 40;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 14, ry + 34);
        ctx.stroke();
      }
    }

    // Center live spectrum equalizer overlay
    const barCount = this.analyserData.length;
    const barW = 14;
    const gap = 8;
    const totalW = barCount * (barW + gap);
    const startX = (w - totalW) / 2;
    for (let i = 0; i < barCount; i++) {
      this.analyserData[i] = Math.max(0.15, this.analyserData[i] * 0.94);
      const val = this.analyserData[i];
      const bh = 24 + val * 150;
      ctx.fillStyle = i % 2 === 0 ? c1 : c2;
      ctx.fillRect(startX + i * (barW + gap), h - 76 - bh, barW, bh);
    }

    // Subtle track title on stream frame
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.title, w / 2, 62);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '500 16px "DM Sans", sans-serif';
    ctx.fillText(`${item.channel}  ·  Mode Video & Audio Latar EMYU`, w / 2, 90);
  }

  public dispose() {
    this.pause();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
