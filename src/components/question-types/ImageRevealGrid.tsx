"use client";

import { useEffect, useMemo, useRef } from "react";
import { Sparkles } from "lucide-react";
import { buildRevealOrder, getRevealedTileCount } from "@/lib/game/reveal-order";
import { playTileFlip } from "@/lib/audio/sound";
import type { GridSize, RevealPattern } from "@/lib/game/types";

interface ImageRevealGridProps {
  imageUrl: string;
  gridSize: GridSize;
  revealPattern: RevealPattern;
  coverColor?: string;
  seed: number;
  elapsedMs: number;
  timeLimitSec: number;
  revealAll: boolean;
  muteFlipSound?: boolean;
  className?: string;
}

export function ImageRevealGrid({
  imageUrl,
  gridSize,
  revealPattern,
  coverColor = "#4f46e5",
  seed,
  elapsedMs,
  timeLimitSec,
  revealAll,
  muteFlipSound = false,
  className = "",
}: ImageRevealGridProps) {
  const totalTiles = gridSize * gridSize;

  const revealOrder = useMemo(
    () => buildRevealOrder(gridSize, revealPattern, seed),
    [gridSize, revealPattern, seed]
  );

  const revealedCount = revealAll
    ? totalTiles
    : getRevealedTileCount(elapsedMs, timeLimitSec, totalTiles);

  const prevRevealedRef = useRef(0);

  useEffect(() => {
    if (!muteFlipSound && revealedCount > prevRevealedRef.current && !revealAll) {
      playTileFlip();
    }
    prevRevealedRef.current = revealedCount;
  }, [revealedCount, muteFlipSound, revealAll]);

  const revealedSet = useMemo(() => {
    const set = new Set<number>();
    for (let i = 0; i < revealedCount; i++) {
      set.add(revealOrder[i]);
    }
    return set;
  }, [revealOrder, revealedCount]);

  const hiddenCount = Math.max(0, totalTiles - revealedCount);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border-2 border-white/20 bg-slate-950 shadow-2xl ${className}`}
    >
      {/* Aspect ratio 16:10 canvas */}
      <div className="relative aspect-[16/10] w-full select-none overflow-hidden">
        {/* Underlying Target Image */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt="Hình ảnh câu hỏi lật ô"
          className="h-full w-full object-cover"
          draggable={false}
        />

        {/* Tile Cover Grid */}
        <div
          className="absolute inset-0 grid gap-[3px] p-[3px]"
          style={{
            gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: totalTiles }, (_, idx) => {
            const isOpen = revealedSet.has(idx);
            return (
              <div key={idx} className="splay-tile-scene">
                <div
                  className={`splay-tile-card ${isOpen ? "is-revealed" : ""}`}
                >
                  <div
                    className="splay-tile-face flex items-center justify-center rounded-md border border-white/25 shadow-inner"
                    style={{
                      background: `linear-gradient(135deg, ${coverColor}, #1e1b4b)`,
                    }}
                  >
                    <span className="text-xs font-black text-white/55 sm:text-sm">
                      {idx + 1}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Live HUD badge showing hidden tiles & early-guess bonus */}
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-slate-950/75 px-3 py-1 text-xs font-bold text-white backdrop-blur">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          {revealAll ? (
            <span>Đã mở toàn bộ ảnh!</span>
          ) : (
            <span>
              Còn <strong className="text-amber-300">{hiddenCount}</strong>/{totalTiles} ô ẩn
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
