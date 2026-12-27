"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Hash } from "lucide-react";
import { AVATAR_CHOICES } from "@/lib/game/types";

interface JoinCardProps {
  defaultPin?: string;
  lockPin?: boolean;
  onJoined?: (data: { mode: "live" | "async"; pin: string }) => void;
}

export function JoinCard({
  defaultPin = "",
  lockPin = false,
  onJoined,
}: JoinCardProps) {
  const router = useRouter();
  const [pin, setPin] = useState(defaultPin);
  const [nickname, setNickname] = useState("");
  const [avatar, setAvatar] = useState<string>(AVATAR_CHOICES[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanedPin = pin.replace(/\D/g, "").slice(0, 6);
    if (cleanedPin.length !== 6) {
      setError("Mã PIN phải gồm đúng 6 chữ số.");
      return;
    }
    if (!nickname.trim()) {
      setError("Hãy nhập biệt danh của bạn.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/sessions/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin: cleanedPin,
          nickname: nickname.trim(),
          avatar,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể tham gia phòng chơi.");
      }

      if (onJoined) {
        onJoined({ mode: data.mode, pin: data.pin });
      } else if (data.mode === "async") {
        router.push(`/solo/${data.pin}`);
      } else {
        router.push(`/play/${data.pin}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã có lỗi xảy ra.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleJoin}
      className="w-full max-w-md space-y-4 rounded-3xl border border-white/20 bg-white p-6 text-slate-900 shadow-2xl sm:p-7"
    >
      {!lockPin ? (
        <div>
          <label
            htmlFor="join-pin"
            className="mb-1.5 block text-xs font-extrabold tracking-wide text-slate-500 uppercase"
          >
            Mã PIN phòng chơi
          </label>
          <div className="relative">
            <Hash className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-violet-500" />
            <input
              id="join-pin"
              name="pin"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="Nhập mã PIN 6 số"
              className={`w-full rounded-2xl border-2 border-slate-200 bg-slate-50 py-3.5 pr-4 pl-11 text-center font-mono font-black text-slate-900 outline-none transition focus:border-violet-600 focus:bg-white ${
                pin.length > 0
                  ? "text-2xl tracking-[0.25em]"
                  : "text-base tracking-normal font-sans font-semibold"
              }`}
            />
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-violet-50 px-4 py-3 text-center">
          <div className="text-[11px] font-bold tracking-wider text-violet-600 uppercase">
            Mã phòng
          </div>
          <div className="font-mono text-3xl font-black tracking-[0.25em] text-violet-900">
            {pin}
          </div>
        </div>
      )}

      <div>
        <label
          htmlFor="join-nickname"
          className="mb-1.5 block text-xs font-extrabold tracking-wide text-slate-500 uppercase"
        >
          Biệt danh của bạn
        </label>
        <input
          id="join-nickname"
          name="nickname"
          type="text"
          autoComplete="nickname"
          maxLength={24}
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="VD: Minh Anh, Siêu Nhân..."
          className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-base font-bold text-slate-900 outline-none transition focus:border-violet-600 focus:bg-white"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-extrabold tracking-wide text-slate-500 uppercase">
          Chọn nhân vật
        </label>
        <div className="grid grid-cols-6 gap-2">
          {AVATAR_CHOICES.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => setAvatar(emoji)}
              className={`flex h-11 items-center justify-center rounded-xl text-2xl transition ${
                avatar === emoji
                  ? "scale-110 bg-violet-100 ring-2 ring-violet-600"
                  : "bg-slate-100 hover:bg-slate-200"
              }`}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
          {error}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 py-3.5 text-base font-extrabold text-white shadow-lg transition hover:from-violet-700 hover:to-indigo-700 disabled:opacity-60"
      >
        {loading ? "Đang vào phòng..." : "Tham gia ngay"}
        <ArrowRight className="h-5 w-5" />
      </button>
    </form>
  );
}
