"use client";

import { Flame, Trophy } from "lucide-react";
import type { RankedPlayer } from "./Podium";

export function LeaderboardView({
  players,
  highlightPlayerId,
  title = "Bảng xếp hạng",
}: {
  players: RankedPlayer[];
  highlightPlayerId?: string;
  title?: string;
}) {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <div className="flex items-center justify-center gap-2 text-center">
        <Trophy className="h-6 w-6 text-amber-300" />
        <h2 className="text-2xl font-black text-white sm:text-3xl">{title}</h2>
      </div>

      <div className="space-y-2.5">
        {players.slice(0, 8).map((p, idx) => {
          const isMe = p.id === highlightPlayerId;
          const rankColors = [
            "from-amber-400/30 to-amber-500/10 border-amber-300/50",
            "from-slate-300/25 to-slate-400/10 border-slate-300/40",
            "from-orange-400/25 to-orange-500/10 border-orange-300/40",
          ];
          return (
            <div
              key={p.id}
              className={`animate-splay-pop flex items-center justify-between rounded-2xl border bg-gradient-to-r px-4 py-3.5 backdrop-blur ${
                isMe
                  ? "border-white bg-violet-500/45 ring-2 ring-white/60"
                  : rankColors[idx] || "border-white/15 bg-white/10"
              }`}
              style={{ animationDelay: `${idx * 60}ms` }}
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-black/30 text-sm font-black text-white">
                  {idx + 1}
                </span>
                <span className="text-2xl">{p.avatar}</span>
                <span className="text-base font-extrabold text-white">
                  {p.nickname}
                  {isMe ? (
                    <span className="ml-2 rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-black text-slate-950">
                      BẠN
                    </span>
                  ) : null}
                </span>
              </div>

              <div className="flex items-center gap-3">
                {p.streak >= 2 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/30 px-2.5 py-1 text-xs font-bold text-orange-200">
                    <Flame className="h-3.5 w-3.5 text-orange-400" />
                    {p.streak} chuỗi
                  </span>
                ) : null}
                <span className="font-mono text-lg font-black text-amber-300">
                  {p.score.toLocaleString("vi-VN")}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
