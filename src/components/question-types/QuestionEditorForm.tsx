"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Image as ImageIcon,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { ImageRevealGrid } from "./ImageRevealGrid";
import { QUESTION_TYPE_LIST, QUESTION_TYPE_REGISTRY } from "./registry";
import { SAMPLE_IMAGES } from "@/lib/game/sample-quiz";
import { createClient } from "@/lib/supabase/client";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import type {
  GridSize,
  QuestionOption,
  QuestionType,
  RevealPattern,
} from "@/lib/game/types";

export interface EditableQuestion {
  localId: string;
  type: QuestionType;
  prompt: string;
  media_url: string;
  time_limit: number;
  points: number;
  explanation: string;
  options: QuestionOption[];
  partialCredit: boolean;
  gridSize: GridSize;
  revealPattern: RevealPattern;
  coverColor: string;
}

interface QuestionEditorFormProps {
  question: EditableQuestion;
  onChange: (updated: EditableQuestion) => void;
}

const COVER_COLORS = [
  "#4f46e5",
  "#7c3aed",
  "#0f766e",
  "#be123c",
  "#b45309",
  "#1d4ed8",
];

export function QuestionEditorForm({
  question,
  onChange,
}: QuestionEditorFormProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewRunning, setPreviewRunning] = useState(false);
  const [previewElapsed, setPreviewElapsed] = useState(0);
  const [previewSeed, setPreviewSeed] = useState(42);

  useEffect(() => {
    setPreviewRunning(false);
    setPreviewElapsed(0);
  }, [question.localId]);

  useEffect(() => {
    if (!previewRunning) return;
    const start = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - start;
      if (elapsed >= question.time_limit * 1000) {
        setPreviewElapsed(question.time_limit * 1000);
        setPreviewRunning(false);
      } else {
        setPreviewElapsed(elapsed);
      }
    }, 120);
    return () => window.clearInterval(timer);
  }, [previewRunning, question.time_limit]);

  const handleTypeChange = (nextType: QuestionType) => {
    if (nextType === question.type) return;
    const meta = QUESTION_TYPE_REGISTRY[nextType];
    const defaults = meta.createDefaultConfig() as {
      options: QuestionOption[];
      partialCredit?: boolean;
      gridSize?: GridSize;
      revealPattern?: RevealPattern;
      coverColor?: string;
    };

    onChange({
      ...question,
      type: nextType,
      media_url:
        nextType === "image_reveal"
          ? question.media_url || meta.defaultMediaUrl || "/samples/eiffel-tower.svg"
          : question.media_url,
      options:
        nextType === "true_false"
          ? defaults.options
          : question.type === "true_false"
          ? defaults.options
          : question.options,
      partialCredit: defaults.partialCredit ?? question.partialCredit,
      gridSize: defaults.gridSize ?? question.gridSize,
      revealPattern: defaults.revealPattern ?? question.revealPattern,
      coverColor: defaults.coverColor ?? question.coverColor,
    });
  };

  const handleToggleCorrect = (optId: string) => {
    const nextOptions = question.options.map((opt) => {
      if (question.type === "multi_select") {
        return opt.id === optId ? { ...opt, isCorrect: !opt.isCorrect } : opt;
      }
      return { ...opt, isCorrect: opt.id === optId };
    });
    onChange({ ...question, options: nextOptions });
  };

  const handleOptionText = (optId: string, text: string) => {
    onChange({
      ...question,
      options: question.options.map((o) => (o.id === optId ? { ...o, text } : o)),
    });
  };

  const handleAddOption = () => {
    if (question.options.length >= 4 || question.type === "true_false") return;
    onChange({
      ...question,
      options: [
        ...question.options,
        {
          id: `opt-${Date.now()}`,
          text: `Đáp án ${question.options.length + 1}`,
          isCorrect: false,
        },
      ],
    });
  };

  const handleRemoveOption = (optId: string) => {
    if (question.options.length <= 2 || question.type === "true_false") return;
    const filtered = question.options.filter((o) => o.id !== optId);
    if (!filtered.some((o) => o.isCorrect)) {
      filtered[0] = { ...filtered[0], isCorrect: true };
    }
    onChange({ ...question, options: filtered });
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    if (!getSupabasePublicEnv().isConfigured) {
      setUploadError(
        "Chưa kết nối Supabase Storage. Bạn có thể dán URL ảnh hoặc chọn ảnh mẫu bên dưới."
      );
      return;
    }

    setUploading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Vui lòng đăng nhập lại để tải ảnh lên.");

      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `${user.id}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;

      const { error } = await supabase.storage
        .from("quiz-media")
        .upload(filePath, file, { upsert: true });
      if (error) throw error;

      const { data } = supabase.storage.from("quiz-media").getPublicUrl(filePath);
      onChange({ ...question, media_url: data.publicUrl });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Tải ảnh lên thất bại."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Question Type Selector */}
      <div>
        <label className="mb-2 block text-xs font-bold tracking-wide text-slate-500 uppercase">
          Loại câu hỏi
        </label>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {QUESTION_TYPE_LIST.map((item) => {
            const active = question.type === item.type;
            return (
              <button
                key={item.type}
                type="button"
                onClick={() => handleTypeChange(item.type)}
                className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition ${
                  active
                    ? "border-violet-600 bg-violet-50 ring-2 ring-violet-200"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-2">
                  <item.icon
                    className={`h-4 w-4 ${
                      active ? "text-violet-700" : "text-slate-500"
                    }`}
                  />
                  <span
                    className={`text-sm font-bold ${
                      active ? "text-violet-900" : "text-slate-800"
                    }`}
                  >
                    {item.shortLabel}
                  </span>
                </div>
                <p className="line-clamp-2 text-xs text-slate-500">
                  {item.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Prompt */}
      <div>
        <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-500 uppercase">
          Nội dung câu hỏi
        </label>
        <textarea
          rows={2}
          value={question.prompt}
          onChange={(e) => onChange({ ...question, prompt: e.target.value })}
          placeholder="Nhập câu hỏi hấp dẫn cho người chơi..."
          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-semibold text-slate-900 shadow-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-200"
        />
      </div>

      {/* Time Limit & Points */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div>
          <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-500 uppercase">
            Thời gian (giây)
          </label>
          <select
            value={question.time_limit}
            onChange={(e) =>
              onChange({ ...question, time_limit: Number(e.target.value) })
            }
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-violet-500"
          >
            {[10, 15, 20, 30, 45, 60, 90].map((s) => (
              <option key={s} value={s}>
                {s} giây
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-500 uppercase">
            Điểm cơ bản
          </label>
          <select
            value={question.points}
            onChange={(e) =>
              onChange({ ...question, points: Number(e.target.value) })
            }
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-violet-500"
          >
            {[500, 1000, 1500, 2000].map((p) => (
              <option key={p} value={p}>
                {p} điểm {p === 2000 ? "(x2)" : ""}
              </option>
            ))}
          </select>
        </div>

        {question.type === "multi_select" ? (
          <div className="col-span-2 flex items-end sm:col-span-1">
            <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={question.partialCredit}
                onChange={(e) =>
                  onChange({ ...question, partialCredit: e.target.checked })
                }
                className="h-4 w-4 rounded accent-violet-600"
              />
              Tính điểm một phần nếu chọn đúng một vài đáp án
            </label>
          </div>
        ) : null}
      </div>

      {/* Media & Image Reveal Configuration */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <ImageIcon className="h-4 w-4 text-violet-600" />
            {question.type === "image_reveal"
              ? "Cấu hình Lật ô hình ảnh 3D"
              : "Hình ảnh minh họa (tùy chọn)"}
          </span>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-violet-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-violet-50">
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Đang tải lên..." : "Tải ảnh từ máy"}
            <input
              type="file"
              accept="image/*"
              onChange={handleUploadImage}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={question.media_url}
            onChange={(e) => onChange({ ...question, media_url: e.target.value })}
            placeholder="Dán URL hình ảnh (https://...) hoặc chọn mẫu bên dưới"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-violet-500"
          />
          {question.media_url ? (
            <button
              type="button"
              onClick={() => onChange({ ...question, media_url: "" })}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
            >
              Xóa ảnh
            </button>
          ) : null}
        </div>

        {/* Sample images quick picks */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Ảnh mẫu nhanh:</span>
          {SAMPLE_IMAGES.map((sample) => (
            <button
              key={sample.url}
              type="button"
              onClick={() => onChange({ ...question, media_url: sample.url })}
              className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                question.media_url === sample.url
                  ? "border-violet-500 bg-violet-100 text-violet-800"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              {sample.label}
            </button>
          ))}
        </div>

        {uploadError ? (
          <p className="mt-2 text-xs font-medium text-rose-600">{uploadError}</p>
        ) : null}

        {/* Extra controls & live preview for Image Reveal */}
        {question.type === "image_reveal" ? (
          <div className="mt-4 space-y-4 border-t border-slate-200 pt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Kích thước lưới ô
                </label>
                <select
                  value={question.gridSize}
                  onChange={(e) =>
                    onChange({
                      ...question,
                      gridSize: Number(e.target.value) as GridSize,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold"
                >
                  <option value={3}>3 × 3 (9 ô — Dễ)</option>
                  <option value={4}>4 × 4 (16 ô — Tiêu chuẩn)</option>
                  <option value={5}>5 × 5 (25 ô — Khó)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Kiểu lật ô
                </label>
                <select
                  value={question.revealPattern}
                  onChange={(e) =>
                    onChange({
                      ...question,
                      revealPattern: e.target.value as RevealPattern,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold"
                >
                  <option value="spiral_out">Xoắn ốc từ tâm ra</option>
                  <option value="random">Ngẫu nhiên đồng bộ</option>
                  <option value="spiral_in">Xoắn ốc từ ngoài vào</option>
                  <option value="top_to_bottom">Từ trên xuống dưới</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Màu ô che
                </label>
                <div className="flex items-center gap-2 pt-1">
                  {COVER_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => onChange({ ...question, coverColor: color })}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        question.coverColor === color
                          ? "scale-110 border-slate-900"
                          : "border-white shadow"
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {question.media_url ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-600">
                    Xem trước hiệu ứng lật ô
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewSeed(Math.floor(Math.random() * 9999));
                        setPreviewElapsed(0);
                        setPreviewRunning(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-700"
                    >
                      <Play className="h-3 w-3" />
                      Chạy thử lật ô
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewRunning(false);
                        setPreviewElapsed(0);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Đặt lại
                    </button>
                  </div>
                </div>
                <div className="mx-auto max-w-md">
                  <ImageRevealGrid
                    imageUrl={question.media_url}
                    gridSize={question.gridSize}
                    revealPattern={question.revealPattern}
                    coverColor={question.coverColor}
                    seed={previewSeed}
                    elapsedMs={previewElapsed}
                    timeLimitSec={question.time_limit}
                    revealAll={false}
                    muteFlipSound
                  />
                </div>
              </div>
            ) : null}
          </div>
        ) : question.media_url ? (
          <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={question.media_url}
              alt="Xem trước ảnh"
              className="mx-auto max-h-48 rounded-lg object-contain"
            />
          </div>
        ) : null}
      </div>

      {/* Options Editor */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-xs font-bold tracking-wide text-slate-500 uppercase">
            Các phương án trả lời{" "}
            {question.type === "multi_select"
              ? "(tích chọn tất cả đáp án đúng)"
              : "(chọn 1 đáp án đúng)"}
          </label>
          {question.type !== "true_false" && question.options.length < 4 ? (
            <button
              type="button"
              onClick={handleAddOption}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm lựa chọn
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {question.options.map((opt, idx) => {
            const colors = [
              "border-rose-300 bg-rose-50/60",
              "border-sky-300 bg-sky-50/60",
              "border-amber-300 bg-amber-50/60",
              "border-emerald-300 bg-emerald-50/60",
            ];
            return (
              <div
                key={opt.id}
                className={`flex items-center gap-2.5 rounded-2xl border p-3 ${
                  opt.isCorrect
                    ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200"
                    : colors[idx % colors.length]
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleToggleCorrect(opt.id)}
                  title="Đánh dấu là đáp án đúng"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 transition ${
                    opt.isCorrect
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-300 bg-white text-transparent hover:border-emerald-400"
                  }`}
                >
                  <Check className="h-4 w-4 stroke-[3]" />
                </button>

                <input
                  type="text"
                  value={opt.text}
                  disabled={question.type === "true_false"}
                  onChange={(e) => handleOptionText(opt.id, e.target.value)}
                  placeholder={`Nhập đáp án ${idx + 1}...`}
                  className="min-w-0 flex-1 rounded-lg bg-white/90 px-3 py-2 text-sm font-semibold text-slate-900 outline-none ring-1 ring-slate-200 focus:ring-2 focus:ring-violet-400 disabled:bg-transparent disabled:ring-0"
                />

                {question.type !== "true_false" && question.options.length > 2 ? (
                  <button
                    type="button"
                    onClick={() => handleRemoveOption(opt.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-100 hover:text-rose-600"
                    title="Xóa đáp án"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* Explanation */}
      <div>
        <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-500 uppercase">
          Giải thích sau khi công bố đáp án (tùy chọn)
        </label>
        <input
          type="text"
          value={question.explanation}
          onChange={(e) =>
            onChange({ ...question, explanation: e.target.value })
          }
          placeholder="Ghi chú ngắn giúp người chơi hiểu vì sao đáp án đó đúng..."
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-violet-500"
        />
      </div>
    </div>
  );
}
