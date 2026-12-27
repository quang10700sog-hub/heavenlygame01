"use client";

import { useEffect } from "react";
import confetti from "canvas-confetti";
import { Crown, Flame, Medal, Trophy } from "lucide-react";
import { playFanfare } from "@/lib/audio/sound";

export interface RankedPlayer {
  id: string;
  nickname: string;
  avatar: string;
  score: number;
  streak: number;
}

export function Podium({
  players,
  highlightPlayerId,
}: {
  players: RankedPlayer[];
  highlightPlayerId?: string;
}) {
  useEffect(() => {
    playFanfare();
    const timer = window.setTimeout(() => {
      confetti({
        particleCount: 90,
        spread: 75,
        origin: { y: 0.6 },
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, []);

  const top3 = players.slice(0, 3);
  const first = top3[0];
  const second = top3[1];
  const third = top3[2];

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8">
      <div className="text-center">
        <div className="mx-auto mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300 ring-2 ring-amber-400/40">
          <Trophy className="h-8 w-8" />
        </div>
        <h2 className="text-3xl font-black text-white sm:text-4xl">
          Bục Vinh Quang
        </h2>
        <p className="mt-1 text-sm text-indigo-200">
          Chúc mừng những người chơi xuất sắc nhất!
        </p>
      </div>

      {/* Podium Columns */}
      {top3.length > 0 ? (
        <div className="grid grid-cols-3 items-end gap-3 pt-4 sm:gap-5">
          {/* 2nd Place */}
          <div className="flex flex-col items-center">
            {second ? (
              <>
                <div className="mb-2 text-4xl sm:text-5xl">{second.avatar}</div>
                <p className="max-w-full truncate text-sm font-extrabold text-white sm:text-base">
                  {second.nickname}
                </p>
                <p className="mb-3 text-xs font-bold text-slate-300">
                  {second.score.toLocaleString("vi-VN")} điểm
                </p>
                <div className="flex h-28 w-full flex-col items-center justify-center rounded-t-2xl border-t-4 border-slate-200 bg-gradient-to-b from-slate-400/90 to-slate-600/90 shadow-xl sm:h-36">
                  <Medal className="h-7 w-7 text-slate-100" />
                  <span className="mt-1 text-2xl font-black text-white">2</span>
                </div>
              </>
            ) : (
              <div className="h-24 w-full rounded-t-2xl bg-white/5" />
            )}
          </div>

          {/* 1st Place */}
          <div className="flex flex-col items-center">
            {first ? (
              <>
                <Crown className="mb-1 h-8 w-8 animate-bounce text-amber-300" />
                <div className="mb-2 text-5xl sm:text-6xl">{first.avatar}</div>
                <p className="max-w-full truncate text-base font-black text-amber-200 sm:text-lg">
                  {first.nickname}
                </p>
                <p className="mb-3 text-sm font-extrabold text-amber-300">
                  {first.score.toLocaleString("vi-VN")} điểm
                </p>
                <div className="flex h-36 w-full flex-col items-center justify-center rounded-t-2xl border-t-4 border-amber-200 bg-gradient-to-b from-amber-400 to-amber-600 shadow-2xl sm:h-48">
                  <Trophy className="h-9 w-9 text-white" />
                  <span className="mt-1 text-3xl font-black text-white">1</span>
                </div>
              </>
            ) : null}
          </div>

          {/* 3rd Place */}
          <div className="flex flex-col items-center">
            {third ? (
              <>
                <div className="mb-2 text-4xl sm:text-5xl">{third.avatar}</div>
                <p className="max-w-full truncate text-sm font-extrabold text-white sm:text-base">
                  {third.nickname}
                </p>
                <p className="mb-3 text-xs font-bold text-orange-200">
                  {third.score.toLocaleString("vi-VN")} điểm
                </p>
                <div className="flex h-20 w-full flex-col items-center justify-center rounded-t-2xl border-t-4 border-orange-200 bg-gradient-to-b from-orange-500/90 to-amber-800/90 shadow-xl sm:h-28">
                  <Medal className="h-6 w-6 text-orange-100" />
                  <span className="mt-1 text-2xl font-black text-white">3</span>
                </div>
              </>
            ) : (
              <div className="h-20 w-full rounded-t-2xl bg-white/5" />
            )}
          </div>
        </div>
      ) : null}

      {/* Full ranking list */}
      {players.length > 0 ? (
        <div className="overflow-hidden rounded-2xl border border-white/15 bg-white/10 backdrop-blur">
          <div className="divide-y divide-white/10">
            {players.map((p, idx) => {
              const isMe = p.id === highlightPlayerId;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between px-4 py-3 ${
                    isMe ? "bg-violet-500/35" : ""
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 text-center text-sm font-black text-indigo-200">
                      #{idx + 1}
                    </span>
                    <span className="text-2xl">{p.avatar}</span>
                    <span className="font-bold text-white">
                      {p.nickname}
                      {isMe ? (
                        <span className="ml-2 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                          BẠN
                        </span>
                      ) : null}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {p.streak >= 2 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/25 px-2 py-0.5 text-xs font-bold text-orange-200">
                        <Flame className="h-3.5 w-3.5 text-orange-400" />
                        {p.streak}
                      </span>
                    ) : null}
                    <span className="font-mono text-base font-black text-amber-300">
                      {p.score.toLocaleString("vi-VN")}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
