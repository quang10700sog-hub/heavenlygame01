"use client";

const MUTE_KEY = "splay_sfx_muted_v1";

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (localStorage.getItem(MUTE_KEY) === "1") return null;
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function isSoundMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // ignore storage quota errors
  }
}

function tone(
  freq: number,
  durationSec: number,
  type: OscillatorType = "sine",
  gainPeak = 0.08,
  delaySec = 0
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playTileFlip() {
  tone(520, 0.06, "triangle", 0.035);
}

export function playCountdownTick(finalBeep = false) {
  tone(finalBeep ? 880 : 440, finalBeep ? 0.22 : 0.09, "sine", 0.08);
}

export function playCorrect() {
  tone(523.25, 0.12, "triangle", 0.1, 0);
  tone(659.25, 0.12, "triangle", 0.1, 0.09);
  tone(783.99, 0.22, "triangle", 0.12, 0.18);
}

export function playWrong() {
  tone(240, 0.16, "sawtooth", 0.06, 0);
  tone(185, 0.24, "sawtooth", 0.06, 0.13);
}

export function playFanfare() {
  tone(523.25, 0.12, "triangle", 0.1, 0);
  tone(659.25, 0.12, "triangle", 0.1, 0.1);
  tone(783.99, 0.14, "triangle", 0.11, 0.2);
  tone(1046.5, 0.35, "triangle", 0.13, 0.32);
}
