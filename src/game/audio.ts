import {
  loadAllCustomConductorAudio,
  loadStaticConductorManifest,
} from './conductorAudioStore';
import {
  CONDUCTOR_CALLOUT_BY_ID,
  type ConductorCalloutId,
} from './conductorVoice';
import type { HornUpgrade } from './types';
import { getApiUrl } from '../utils/backendUrl';

export interface RadioTrack {
  id: string;
  title: string;
  bpm: number;
  notes: number[];
  isLocal?: boolean;
  url?: string;
}

const BUILTIN_FOLK_TRACKS: RadioTrack[] = [
  { id: 'folk-1', title: 'ভাটিয়ালি সুর · বাংলা লোকসংগীত', bpm: 92, notes: [261.63, 293.66, 329.63, 392.0, 329.63, 293.66, 261.63, 220.0] },
  { id: 'folk-2', title: 'দোতারা বাউল · সাভার হাইওয়ে', bpm: 108, notes: [293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 246.94] },
  { id: 'folk-3', title: 'সন্ধ্যা বাঁশি · আরিচা রোড', bpm: 84, notes: [220.0, 261.63, 293.66, 329.63, 293.66, 261.63, 220.0, 196.0] },
];

export class DLBSAudioEngine {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private roadGain: GainNode | null = null;
  private roadFilter: BiquadFilterNode | null = null;
  private roadSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private muted = false;
  private radioOn = false;
  private radioTimer = 0;
  private radioNoteIdx = 0;
  private tracks: RadioTrack[] = [...BUILTIN_FOLK_TRACKS];
  private trackIdx = 0;
  private localAudio: HTMLAudioElement | null = null;
  private speechAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;

  ensureInit(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.setupEngineNodes();
      this.setupRainNoise();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private setupEngineNodes(): void {
    if (!this.ctx) return;
    // Rich Hino diesel bus engine: sawtooth + square harmonic + sub rumble
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 68;

    const sub = this.ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 34;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 460;
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.0;

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    sub.start();

    this.engineOsc = osc;
    this.engineSubOsc = sub;
    this.engineFilter = filter;
    this.engineGain = gain;

    // Continuous rolling road/tire hum scaled by bus speed
    const bufSize = this.ctx.sampleRate * 2;
    const roadBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const rData = roadBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      rData[i] = Math.random() * 2 - 1;
    }
    const roadSrc = this.ctx.createBufferSource();
    roadSrc.buffer = roadBuf;
    roadSrc.loop = true;

    const roadFlt = this.ctx.createBiquadFilter();
    roadFlt.type = 'bandpass';
    roadFlt.frequency.value = 260;
    roadFlt.Q.value = 0.7;

    const roadG = this.ctx.createGain();
    roadG.gain.value = 0.0;

    roadSrc.connect(roadFlt);
    roadFlt.connect(roadG);
    roadG.connect(this.ctx.destination);
    roadSrc.start();

    this.roadSource = roadSrc;
    this.roadFilter = roadFlt;
    this.roadGain = roadG;
  }

  private setupRainNoise(): void {
    if (!this.ctx) return;
    const bufSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.6;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.0;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    source.start();

    this.rainSource = source;
    this.rainGain = gain;
  }

  updateAmbient(engineOn: boolean, rpm: number, speedKmh: number, raining: boolean): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.engineSubOsc || this.muted) return;
    const now = this.ctx.currentTime;
    const absSpd = Math.abs(speedKmh);
    // Clearly audible diesel bus rumble on both phone speakers & desktop headphones
    const targetGain = engineOn
      ? Math.min(0.24, 0.085 + (rpm / 3200) * 0.1 + Math.min(absSpd / 120, 0.055))
      : 0;
    const baseFreq = 62 + (rpm / 3200) * 115 + Math.min(absSpd * 0.55, 36);
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.07);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
    if (this.engineFilter) {
      this.engineFilter.frequency.setTargetAtTime(380 + (rpm / 3200) * 520, now, 0.06);
    }
    if (this.roadGain && this.roadFilter) {
      const roadVol = Math.min(0.11, (absSpd / 110) * 0.11);
      this.roadGain.gain.setTargetAtTime(roadVol, now, 0.09);
      this.roadFilter.frequency.setTargetAtTime(220 + absSpd * 2.8, now, 0.08);
    }

    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(raining ? 0.055 : 0.0, now, 0.4);
    }
  }

  playHorn(upgrade: HornUpgrade, air = false): void {
    this.ensureInit();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    if (!air || upgrade === 'standard') {
      const f1 = air ? 390 : 320;
      const f2 = air ? 495 : 400;
      [f1, f2].forEach((freq) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = air ? 'sawtooth' : 'square';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(air ? 0.14 : 0.09, now + 0.02);
        g.gain.setValueAtTime(air ? 0.13 : 0.08, now + 0.36);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.5);
      });
      return;
    }

    if (upgrade === 'hydraulic') {
      const notes = [330, 440, 392, 523];
      notes.forEach((n, i) => {
        if (!this.ctx) return;
        const t = now + i * 0.11;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(n, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.14, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.16);
      });
      return;
    }

    // Musical BD bus air horn
    const melody = [392, 440, 523, 440, 659, 523];
    melody.forEach((n, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.095;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    });
  }

  playDoorHiss(opening: boolean): void {
    this.ensureInit();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * 0.35);
    const buffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(opening ? 2400 : 1500, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  }

  playCollision(intensity = 0.6): void {
    this.ensureInit();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.24);
    g.gain.setValueAtTime(Math.min(0.32, 0.1 + intensity * 0.22), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  playCashPing(): void {
    this.ensureInit();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [784, 1046.5].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      g.gain.setValueAtTime(0.08, now + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.22);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.24);
    });
  }

  playWashSpray(): void {
    this.ensureInit();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * 1.1);
    const buffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.setValueAtTime(1600, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  }

  playIndicatorTick(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now);
    g.gain.setValueAtTime(0.025, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  playAiHorn(distanceFactor = 0.6): void {
    if (!this.ctx || this.muted) return;
    const vol = Math.max(0.015, Math.min(0.09, 0.08 * distanceFactor));
    const now = this.ctx.currentTime;
    [340, 425].forEach((freq) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  }

  private helperAudio: HTMLAudioElement | null = null;
  private ttsBlobCache = new Map<string, string>();
  private customConductorUrls = new Map<ConductorCalloutId, string>();
  private staticConductorUrls = new Map<ConductorCalloutId, string>();
  private calloutQueue: Array<{ id: ConductorCalloutId; text: string }> = [];
  private isSpeakingActive = false;
  private activeCalloutId: ConductorCalloutId | null = null;
  private activeHelperText = '';
  private activeSessionToken = 0;
  private activeSpeechSafetyTimer = 0;
  private ttsCooldownUntil = 0;
  private onlineTtsEnabled = true;

  public setOnlineTtsEnabled(enabled: boolean): void {
    this.onlineTtsEnabled = enabled;
  }

  public getActiveHelperText(): string {
    return this.activeHelperText;
  }

  public async loadCustomConductorAudios(): Promise<void> {
    try {
      const [customMap, staticMap] = await Promise.all([
        loadAllCustomConductorAudio(),
        loadStaticConductorManifest(),
      ]);
      for (const oldUrl of this.customConductorUrls.values()) {
        if (oldUrl.startsWith('blob:')) URL.revokeObjectURL(oldUrl);
      }
      this.customConductorUrls.clear();
      for (const [id, meta] of Object.entries(customMap)) {
        if (meta?.url) this.customConductorUrls.set(id as ConductorCalloutId, meta.url);
      }
      this.staticConductorUrls.clear();
      for (const [id, url] of Object.entries(staticMap)) {
        if (url) this.staticConductorUrls.set(id as ConductorCalloutId, url);
      }
    } catch {
      // ignore storage load errors
    }
  }

  public setCustomConductorAudio(id: ConductorCalloutId, url: string | null): void {
    const prev = this.customConductorUrls.get(id);
    if (prev && prev.startsWith('blob:')) {
      URL.revokeObjectURL(prev);
    }
    if (url) {
      this.customConductorUrls.set(id, url);
    } else {
      this.customConductorUrls.delete(id);
    }
  }

  public stopAllSpeech(): void {
    this.activeSessionToken++;
    this.calloutQueue = [];
    this.isSpeakingActive = false;
    this.activeCalloutId = null;
    this.activeHelperText = '';
    if (this.activeSpeechSafetyTimer) {
      clearTimeout(this.activeSpeechSafetyTimer);
      this.activeSpeechSafetyTimer = 0;
    }
    if (this.helperAudio) {
      this.helperAudio.onended = null;
      this.helperAudio.onerror = null;
      this.helperAudio.onloadedmetadata = null;
      this.helperAudio.pause();
      this.helperAudio.currentTime = 0;
      this.helperAudio = null;
    }
    if (this.speechAvailable) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public speakConductorCallout(id: ConductorCalloutId, preview = false): void {
    const def = CONDUCTOR_CALLOUT_BY_ID[id];
    if (!def) return;
    if (this.muted && !preview) return;
    this.ensureInit();

    if (preview) {
      this.stopAllSpeech();
      this.playNextCallout({ id: def.id, text: def.text });
      return;
    }

    // Never duplicate currently speaking callout or an already queued callout
    if (this.isSpeakingActive && this.activeCalloutId === def.id) return;
    if (this.calloutQueue.some((q) => q.id === def.id)) return;

    // Never interrupt an active callout — queue until current finishes
    if (this.isSpeakingActive) {
      if (this.calloutQueue.length < 2) {
        this.calloutQueue.push({ id: def.id, text: def.text });
      }
      return;
    }

    this.playNextCallout({ id: def.id, text: def.text });
  }

  private playNextCallout(item: { id: ConductorCalloutId; text: string }): void {
    const token = ++this.activeSessionToken;
    this.isSpeakingActive = true;
    this.activeCalloutId = item.id;
    this.activeHelperText = item.text;

    const finishCurrent = () => {
      if (token !== this.activeSessionToken) return;
      if (this.activeSpeechSafetyTimer) {
        clearTimeout(this.activeSpeechSafetyTimer);
        this.activeSpeechSafetyTimer = 0;
      }
      if (this.helperAudio) {
        this.helperAudio.onended = null;
        this.helperAudio.onerror = null;
        this.helperAudio.onloadedmetadata = null;
        this.helperAudio = null;
      }
      this.isSpeakingActive = false;
      this.activeCalloutId = null;
      this.activeHelperText = '';

      const next = this.calloutQueue.shift();
      if (next && !this.muted) {
        this.playNextCallout(next);
      }
    };

    const scheduleSafetyFinish = (ms: number) => {
      if (this.activeSpeechSafetyTimer) clearTimeout(this.activeSpeechSafetyTimer);
      this.activeSpeechSafetyTimer = window.setTimeout(() => {
        finishCurrent();
      }, ms);
    };

    const playAudioUrl = (url: string, rate: number, onFail: () => void) => {
      if (token !== this.activeSessionToken) return;
      const a = new Audio(url);
      a.volume = 1.0;
      a.playbackRate = rate;
      this.helperAudio = a;
      scheduleSafetyFinish(18_000);
      a.onloadedmetadata = () => {
        if (token !== this.activeSessionToken) return;
        if (Number.isFinite(a.duration) && a.duration > 0) {
          scheduleSafetyFinish(Math.ceil((a.duration / Math.max(0.5, rate)) * 1000) + 1500);
        }
      };
      a.onended = () => finishCurrent();
      a.onerror = () => {
        if (token === this.activeSessionToken) onFail();
      };
      a.play().catch(() => {
        if (token === this.activeSessionToken) onFail();
      });
    };

    const playTtsOrFallback = () => {
      if (token !== this.activeSessionToken) return;
      const cached = this.ttsBlobCache.get(item.text);
      if (cached) {
        playAudioUrl(cached, 1.24, () => this.playBrowserSpeech(item.text, token, finishCurrent, scheduleSafetyFinish));
        return;
      }

      const now = Date.now();
      if (!this.onlineTtsEnabled || (typeof navigator !== 'undefined' && !navigator.onLine) || now < this.ttsCooldownUntil) {
        this.playBrowserSpeech(item.text, token, finishCurrent, scheduleSafetyFinish);
        return;
      }

      scheduleSafetyFinish(12_000);
      fetch(getApiUrl('/api/tts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: item.text }),
      })
        .then(async (res) => {
          if (token !== this.activeSessionToken) return;
          const fallbackReason = res.headers.get('X-TTS-Fallback');
          if (res.status === 204 || res.status === 429 || fallbackReason) {
            const retrySec = Number(res.headers.get('Retry-After')) || 0;
            if (res.status === 429 || fallbackReason === 'rate_limited' || fallbackReason === 'unavailable') {
              this.ttsCooldownUntil = Date.now() + (retrySec > 0 ? retrySec * 1000 : 30 * 60_000);
            }
            this.playBrowserSpeech(item.text, token, finishCurrent, scheduleSafetyFinish);
            return;
          }
          if (!res.ok) {
            this.playBrowserSpeech(item.text, token, finishCurrent, scheduleSafetyFinish);
            return;
          }
          const blob = await res.blob();
          if (token !== this.activeSessionToken) return;
          if (blob.size < 100) {
            this.playBrowserSpeech(item.text, token, finishCurrent, scheduleSafetyFinish);
            return;
          }
          const url = URL.createObjectURL(blob);
          if (this.ttsBlobCache.size > 100) {
            const oldest = this.ttsBlobCache.keys().next().value;
            if (oldest) {
              URL.revokeObjectURL(this.ttsBlobCache.get(oldest)!);
              this.ttsBlobCache.delete(oldest);
            }
          }
          this.ttsBlobCache.set(item.text, url);
          playAudioUrl(url, 1.24, () => this.playBrowserSpeech(item.text, token, finishCurrent, scheduleSafetyFinish));
        })
        .catch(() => {
          if (token === this.activeSessionToken) {
            this.playBrowserSpeech(item.text, token, finishCurrent, scheduleSafetyFinish);
          }
        });
    };

    const customUrl = this.customConductorUrls.get(item.id);
    if (customUrl) {
      playAudioUrl(customUrl, 1.0, () => {
        const staticUrl = this.staticConductorUrls.get(item.id);
        if (staticUrl) {
          playAudioUrl(staticUrl, 1.0, playTtsOrFallback);
        } else {
          playTtsOrFallback();
        }
      });
      return;
    }

    const staticUrl = this.staticConductorUrls.get(item.id);
    if (staticUrl) {
      playAudioUrl(staticUrl, 1.0, playTtsOrFallback);
      return;
    }

    playTtsOrFallback();
  }

  private playBrowserSpeech(
    text: string,
    token: number,
    finishCurrent: () => void,
    scheduleSafetyFinish: (ms: number) => void,
  ): void {
    if (token !== this.activeSessionToken) return;
    if (!this.speechAvailable) {
      scheduleSafetyFinish(3200);
      return;
    }
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      const u = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const bnVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('bn-bd')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('bn'));
      if (bnVoice) u.voice = bnVoice;
      u.lang = bnVoice?.lang || 'bn-BD';
      u.rate = 1.2;
      u.pitch = 0.68;
      u.volume = 1.0;

      const estMs = Math.max(4000, text.length * 135 + 2200);
      scheduleSafetyFinish(estMs);
      u.onend = () => finishCurrent();
      u.onerror = () => finishCurrent();
      window.speechSynthesis.speak(u);
    } catch {
      scheduleSafetyFinish(3200);
    }
  }

  toggleRadio(): boolean {
    this.ensureInit();
    this.radioOn = !this.radioOn;
    if (this.radioOn) {
      this.playCurrentTrack();
    } else {
      this.stopRadioInternal();
    }
    return this.radioOn;
  }

  nextTrack(): string {
    this.trackIdx = (this.trackIdx + 1) % this.tracks.length;
    if (this.radioOn) {
      this.stopRadioInternal();
      this.playCurrentTrack();
    }
    return this.tracks[this.trackIdx].title;
  }

  addLocalMp3(file: File): string {
    const url = URL.createObjectURL(file);
    const title = file.name.replace(/\.[^.]+$/, '');
    this.tracks.push({ id: `local-${Date.now()}`, title, bpm: 0, notes: [], isLocal: true, url });
    this.trackIdx = this.tracks.length - 1;
    this.radioOn = true;
    this.stopRadioInternal();
    this.playCurrentTrack();
    return title;
  }

  getCurrentTrackName(): string {
    return this.tracks[this.trackIdx]?.title || '';
  }

  isRadioOn(): boolean {
    return this.radioOn;
  }

  private playCurrentTrack(): void {
    const track = this.tracks[this.trackIdx];
    if (!track) return;
    if (track.isLocal && track.url) {
      this.localAudio = new Audio(track.url);
      this.localAudio.loop = true;
      this.localAudio.volume = 0.38;
      this.localAudio.play().catch(() => {});
      return;
    }
    if (!this.ctx) return;
    const stepMs = Math.round((60 / Math.max(60, track.bpm)) * 1000 * 0.5);
    this.radioTimer = window.setInterval(() => {
      if (!this.ctx || !this.radioOn || this.muted) return;
      const freq = track.notes[this.radioNoteIdx % track.notes.length];
      this.radioNoteIdx++;
      const now = this.ctx.currentTime;
      // Dotara plucked folk note
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + stepMs / 1000 * 0.9);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + stepMs / 1000);
    }, stepMs);
  }

  private stopRadioInternal(): void {
    if (this.radioTimer) {
      clearInterval(this.radioTimer);
      this.radioTimer = 0;
    }
    if (this.localAudio) {
      this.localAudio.pause();
      this.localAudio = null;
    }
  }

  dispose(): void {
    this.stopAllSpeech();
    this.stopRadioInternal();
    for (const url of this.customConductorUrls.values()) {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    }
    this.customConductorUrls.clear();
    for (const url of this.ttsBlobCache.values()) {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    }
    this.ttsBlobCache.clear();
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.roadSource?.stop();
      this.rainSource?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
  }
}
