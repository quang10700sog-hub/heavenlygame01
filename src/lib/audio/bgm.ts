"use client";

export type BgmTheme = "classic" | "corporate" | "party";
export type BgmPhase = "off" | "lobby" | "question" | "reveal" | "podium";

export const BGM_THEMES: Array<{ id: BgmTheme; label: string }> = [
  { id: "classic", label: "Sôi động (Kahoot)" },
  { id: "corporate", label: "Công sở hiện đại" },
  { id: "party", label: "Lễ hội / YEP" },
];

const BGM_MUTE_KEY = "splay_bgm_muted_v1";
const BGM_THEME_KEY = "splay_bgm_theme_v1";

// Musical frequency helper (MIDI note -> Hz)
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface PatternSpec {
  lobbyBpm: number;
  questionBpm: number;
  urgentBpm: number;
  lobbyMelody: Array<number | null>; // 16-step pattern
  lobbyBass: Array<number | null>;
  questionMelody: Array<number | null>;
  questionBass: Array<number | null>;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
}

const PATTERNS: Record<BgmTheme, PatternSpec> = {
  classic: {
    lobbyBpm: 120,
    questionBpm: 132,
    urgentBpm: 162,
    // Catchy bouncy pentatonic / major groove inspired by classic quiz lobbies
    lobbyMelody: [
      72, null, 76, null, 79, null, 76, 74,
      72, null, 69, null, 72, 74, 76, null,
    ],
    lobbyBass: [
      48, null, null, 48, 55, null, null, 55,
      45, null, null, 45, 53, null, 55, null,
    ],
    questionMelody: [
      69, null, 72, 69, 76, null, 74, null,
      72, null, 69, 67, 69, null, 72, 74,
    ],
    questionBass: [
      45, null, 45, null, 48, null, 48, null,
      50, null, 50, null, 52, null, 55, null,
    ],
    leadWave: "triangle",
    bassWave: "sine",
  },
  corporate: {
    lobbyBpm: 108,
    questionBpm: 122,
    urgentBpm: 148,
    lobbyMelody: [
      67, null, 71, null, 74, null, 76, null,
      74, null, 71, 69, 67, null, null, null,
    ],
    lobbyBass: [
      43, null, null, 43, 47, null, null, 47,
      48, null, null, 48, 50, null, 50, null,
    ],
    questionMelody: [
      71, null, 74, null, 78, null, 74, 76,
      74, null, 71, null, 69, null, 71, null,
    ],
    questionBass: [
      47, null, 47, null, 50, null, 50, null,
      45, null, 45, null, 50, null, 52, null,
    ],
    leadWave: "sine",
    bassWave: "triangle",
  },
  party: {
    lobbyBpm: 128,
    questionBpm: 140,
    urgentBpm: 170,
    lobbyMelody: [
      74, 78, 81, null, 78, 81, 86, null,
      83, 81, 78, null, 76, 78, 81, null,
    ],
    lobbyBass: [
      50, null, 50, null, 57, null, 57, null,
      55, null, 55, null, 57, null, 52, null,
    ],
    questionMelody: [
      76, 79, 83, 79, 86, null, 83, 79,
      74, 78, 81, 78, 83, null, 81, 78,
    ],
    questionBass: [
      52, null, 52, 55, 57, null, 57, null,
      50, null, 50, 54, 55, null, 57, null,
    ],
    leadWave: "sawtooth",
    bassWave: "triangle",
  },
};

class BgmEngine {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private step = 0;
  private phase: BgmPhase = "off";
  private theme: BgmTheme = "classic";
  private urgent = false;
  private muted = false;
  private volume = 0.45;
  private customLobbyUrl: string | null = null;
  private mp3Audio: HTMLAudioElement | null = null;

  constructor() {
    if (typeof window !== "undefined") {
      try {
        this.muted = localStorage.getItem(BGM_MUTE_KEY) === "1";
        const savedTheme = localStorage.getItem(BGM_THEME_KEY) as BgmTheme | null;
        if (savedTheme && savedTheme in PATTERNS) {
          this.theme = savedTheme;
        }
      } catch {
        // ignore
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted() {
    return this.muted;
  }

  public getTheme() {
    return this.theme;
  }

  public getVolume() {
    return this.volume;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(BGM_MUTE_KEY, muted ? "1" : "0");
      } catch {
        // ignore
      }
    }
    if (muted) {
      this.stopLoops();
    } else {
      this.ensureContext();
      this.restartCurrent();
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0.05, Math.min(1, vol));
    if (this.mp3Audio) {
      this.mp3Audio.volume = this.volume * 0.7;
    }
  }

  public setTheme(theme: BgmTheme) {
    this.theme = theme;
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(BGM_THEME_KEY, theme);
      } catch {
        // ignore
      }
    }
    if (!this.muted && (this.phase === "lobby" || this.phase === "question")) {
      this.restartCurrent();
    }
  }

  public setCustomLobbyUrl(url: string | null) {
    this.customLobbyUrl = url?.trim() || null;
    if (!this.muted && this.phase === "lobby") {
      this.restartCurrent();
    }
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx && !this.muted && this.phase !== "off") {
      this.restartCurrent();
    }
  }

  public setState(phase: BgmPhase, urgent = false) {
    const changed = this.phase !== phase || this.urgent !== urgent;
    this.phase = phase;
    this.urgent = urgent;
    if (!changed && (this.timer !== null || this.mp3Audio !== null)) {
      return;
    }
    this.restartCurrent();
  }

  public stop() {
    this.phase = "off";
    this.urgent = false;
    this.stopLoops();
  }

  private stopLoops() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.mp3Audio) {
      this.mp3Audio.pause();
      this.mp3Audio = null;
    }
  }

  private restartCurrent() {
    this.stopLoops();
    if (this.muted || this.phase === "off") return;

    // Custom MP3 support during Lobby phase
    if (this.phase === "lobby" && this.customLobbyUrl) {
      try {
        const audio = new Audio(this.customLobbyUrl);
        audio.loop = true;
        audio.volume = this.volume * 0.7;
        audio.play().catch(() => {
          // Fallback to synth if autoplay blocked or URL fails
        });
        this.mp3Audio = audio;
        return;
      } catch {
        // fallback to Web Audio synth below
      }
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.phase === "reveal") {
      this.playRevealChord(ctx);
      return;
    }

    if (this.phase === "podium") {
      this.playPodiumCelebration(ctx);
      return;
    }

    const spec = PATTERNS[this.theme];
    const bpm =
      this.phase === "lobby"
        ? spec.lobbyBpm
        : this.urgent
        ? spec.urgentBpm
        : spec.questionBpm;

    // 16th-note step interval in ms (half-beat / eighth-note feel)
    const stepMs = Math.round((60 / bpm / 2) * 1000);
    this.step = 0;

    const tick = () => {
      if (this.muted || !this.ctx) return;
      if (this.ctx.state === "suspended") return;

      const idx = this.step % 16;
      const melody =
        this.phase === "lobby" ? spec.lobbyMelody : spec.questionMelody;
      const bass = this.phase === "lobby" ? spec.lobbyBass : spec.questionBass;

      const leadMidi = melody[idx];
      const bassMidi = bass[idx];

      // Subtle pitch shift up +2 semitones during final 5s urgent mode!
      const transpose = this.phase === "question" && this.urgent ? 2 : 0;

      if (leadMidi !== null) {
        this.playSynthNote(
          this.ctx,
          midiToFreq(leadMidi + transpose),
          stepMs / 1000 * 0.85,
          spec.leadWave,
          (spec.leadWave === "sawtooth" ? 0.045 : 0.08) * this.volume
        );
      }

      if (bassMidi !== null) {
        this.playSynthNote(
          this.ctx,
          midiToFreq(bassMidi + transpose),
          stepMs / 1000 * 1.15,
          spec.bassWave,
          0.11 * this.volume
        );
      }

      // Punchy kick on beats 0, 4, 8, 12
      if (idx % 4 === 0) {
        this.playKick(this.ctx, 0.14 * this.volume);
      }
      // Crisp hi-hat on off-beats
      if (idx % 2 === 1) {
        this.playHiHat(this.ctx, (this.urgent ? 0.05 : 0.025) * this.volume);
      }
      // Urgent high tick during final 5 seconds
      if (this.phase === "question" && this.urgent && idx % 2 === 0) {
        this.playSynthNote(this.ctx, 1320, 0.04, "sine", 0.055 * this.volume);
      }

      this.step++;
    };

    tick();
    this.timer = window.setInterval(tick, stepMs);
  }

  private playSynthNote(
    ctx: AudioContext,
    freq: number,
    durationSec: number,
    wave: OscillatorType,
    peakGain: number,
    delaySec = 0
  ) {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playKick(ctx: AudioContext, peakGain: number) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);

    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  private playHiHat(ctx: AudioContext, peakGain: number) {
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.03);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 7000;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  private playRevealChord(ctx: AudioContext) {
    const notes = [60, 64, 67, 72];
    notes.forEach((n, i) => {
      this.playSynthNote(
        ctx,
        midiToFreq(n),
        0.38,
        "triangle",
        0.09 * this.volume,
        i * 0.055
      );
    });
  }

  private playPodiumCelebration(ctx: AudioContext) {
    // Quick drumroll build-up followed by triumphant fanfare chord
    for (let i = 0; i < 8; i++) {
      this.playSynthNote(
        ctx,
        180 + i * 25,
        0.06,
        "triangle",
        0.07 * this.volume,
        i * 0.075
      );
    }
    const fanfare = [60, 64, 67, 72, 76, 79];
    fanfare.forEach((n, i) => {
      this.playSynthNote(
        ctx,
        midiToFreq(n),
        0.55,
        "triangle",
        0.1 * this.volume,
        0.65 + i * 0.07
      );
    });
  }
}

export const bgmEngine = new BgmEngine();
