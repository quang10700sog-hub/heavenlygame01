"use client";

import { useEffect, useState } from "react";
import { Music, VolumeX } from "lucide-react";
import {
  BGM_THEMES,
  bgmEngine,
  type BgmPhase,
  type BgmTheme,
} from "@/lib/audio/bgm";

interface MusicControlProps {
  phase: BgmPhase;
  urgent?: boolean;
  customLobbyUrl?: string | null;
  defaultTheme?: BgmTheme;
  compact?: boolean;
}

export function MusicControl({
  phase,
  urgent = false,
  customLobbyUrl = null,
  defaultTheme,
  compact = false,
}: MusicControlProps) {
  const [muted, setMuted] = useState(false);
  const [theme, setTheme] = useState<BgmTheme>("classic");
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    setMuted(bgmEngine.isMuted());
    if (defaultTheme) {
      setTheme(defaultTheme);
      bgmEngine.setTheme(defaultTheme);
    } else {
      setTheme(bgmEngine.getTheme());
    }
  }, [defaultTheme]);

  useEffect(() => {
    bgmEngine.setCustomLobbyUrl(customLobbyUrl);
  }, [customLobbyUrl]);

  useEffect(() => {
    bgmEngine.setState(phase, urgent);
  }, [phase, urgent]);

  // Unlock browser Web Audio on first user interaction anywhere on the page
  useEffect(() => {
    const handleUnlock = () => {
      if (!unlocked) {
        bgmEngine.unlock();
        setUnlocked(true);
      }
    };
    window.addEventListener("pointerdown", handleUnlock, { passive: true });
    window.addEventListener("keydown", handleUnlock, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
    };
  }, [unlocked]);

  useEffect(() => {
    return () => {
      bgmEngine.stop();
    };
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    bgmEngine.setMuted(next);
    if (!next) setUnlocked(true);
  };

  const handleThemeChange = (nextTheme: BgmTheme) => {
    setTheme(nextTheme);
    bgmEngine.setTheme(nextTheme);
    if (muted) {
      setMuted(false);
      bgmEngine.setMuted(false);
    }
  };

  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 p-1 text-xs font-bold text-white backdrop-blur">
      <button
        type="button"
        onClick={toggleMute}
        title={muted ? "Bật nhạc nền" : "Tắt nhạc nền"}
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition ${
          muted
            ? "bg-white/5 text-indigo-200 hover:bg-white/15"
            : "bg-amber-400 text-slate-950 hover:bg-amber-300"
        }`}
      >
        {muted ? (
          <VolumeX className="h-3.5 w-3.5" />
        ) : (
          <Music className="h-3.5 w-3.5 animate-pulse" />
        )}
        <span>{muted ? "Nhạc tắt" : "Nhạc nền"}</span>
      </button>

      {!compact ? (
        <select
          value={theme}
          onChange={(e) => handleThemeChange(e.target.value as BgmTheme)}
          aria-label="Chọn chủ đề nhạc nền"
          className="cursor-pointer rounded-full bg-transparent pr-2 pl-1 text-xs font-semibold text-white outline-none [&>option]:bg-slate-900 [&>option]:text-white"
        >
          {BGM_THEMES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      ) : null}
    </div>
  );
}
