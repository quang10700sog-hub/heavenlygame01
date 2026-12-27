"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Copy,
  Download,
  FileSpreadsheet,
  Plus,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import {
  QuestionEditorForm,
  type EditableQuestion,
} from "@/components/question-types/QuestionEditorForm";
import { QUESTION_TYPE_REGISTRY } from "@/components/question-types/registry";
import { COMPANY_DEPARTMENTS } from "@/lib/company/settings";
import {
  buildSampleQuizCsv,
  downloadCsvFile,
  parseQuizCsv,
} from "@/lib/game/csv";
import type {
  GridSize,
  QuestionOption,
  QuestionType,
  RevealPattern,
} from "@/lib/game/types";

function createBlankQuestion(type: QuestionType = "single_choice"): EditableQuestion {
  const meta = QUESTION_TYPE_REGISTRY[type];
  const cfg = meta.createDefaultConfig() as {
    options: QuestionOption[];
    partialCredit?: boolean;
    gridSize?: GridSize;
    revealPattern?: RevealPattern;
    coverColor?: string;
  };
  return {
    localId: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    prompt: "",
    media_url: meta.defaultMediaUrl ?? "",
    time_limit: 20,
    points: 1000,
    explanation: "",
    options: cfg.options,
    partialCredit: cfg.partialCredit ?? true,
    gridSize: cfg.gridSize ?? 4,
    revealPattern: cfg.revealPattern ?? "spiral_out",
    coverColor: cfg.coverColor ?? "#4f46e5",
  };
}

interface QuizEditorClientProps {
  quizId?: string;
  initialTitle?: string;
  initialDescription?: string;
  initialDepartment?: string;
  initialVisibility?: "private" | "company";
  initialQuestions?: EditableQuestion[];
}

export function QuizEditorClient({
  quizId,
  initialTitle = "",
  initialDescription = "",
  initialDepartment = "Chung",
  initialVisibility = "company",
  initialQuestions,
}: QuizEditorClientProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [department, setDepartment] = useState(initialDepartment);
  const [visibility, setVisibility] = useState<"private" | "company">(
    initialVisibility
  );
  const [questions, setQuestions] = useState<EditableQuestion[]>(
    initialQuestions && initialQuestions.length > 0
      ? initialQuestions
      : [createBlankQuestion("image_reveal")]
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const activeQuestion = questions[activeIndex] ?? questions[0];

  const updateQuestion = (updated: EditableQuestion) => {
    setQuestions((prev) =>
      prev.map((q, idx) => (idx === activeIndex ? updated : q))
    );
  };

  const addQuestion = (type: QuestionType) => {
    const next = createBlankQuestion(type);
    setQuestions((prev) => [...prev, next]);
    setActiveIndex(questions.length);
  };

  const duplicateQuestion = (idx: number) => {
    const source = questions[idx];
    const copy: EditableQuestion = {
      ...source,
      localId: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      options: source.options.map((o) => ({ ...o })),
    };
    const next = [...questions];
    next.splice(idx + 1, 0, copy);
    setQuestions(next);
    setActiveIndex(idx + 1);
  };

  const deleteQuestion = (idx: number) => {
    if (questions.length <= 1) return;
    const next = questions.filter((_, i) => i !== idx);
    setQuestions(next);
    setActiveIndex(Math.max(0, Math.min(activeIndex, next.length - 1)));
  };

  const moveQuestion = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= questions.length) return;
    const next = [...questions];
    [next[idx], next[target]] = [next[target], next[idx]];
    setQuestions(next);
    setActiveIndex(target);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setImportNotice(null);

    const text = await file.text();
    const { questions: imported, errors } = parseQuizCsv(text);

    if (imported.length === 0) {
      setError(
        errors[0] || "Không đọc được câu hỏi hợp lệ nào từ file CSV."
      );
      return;
    }

    // Replace initial empty blank slide if user hasn't typed anything yet
    const isSingleEmpty =
      questions.length === 1 && !questions[0].prompt.trim();

    if (isSingleEmpty) {
      setQuestions(imported);
      setActiveIndex(0);
    } else {
      setQuestions((prev) => [...prev, ...imported]);
      setActiveIndex(questions.length);
    }

    setImportNotice(
      `Đã nhập thành công ${imported.length} câu hỏi từ file ${file.name}!${
        errors.length > 0 ? ` (Bỏ qua ${errors.length} dòng lỗi)` : ""
      }`
    );
  };

  const handleDownloadSampleCsv = () => {
    downloadCsvFile("mau-import-cau-hoi-splay.csv", buildSampleQuizCsv());
  };

  const handleSave = async () => {
    setError(null);
    if (!title.trim()) {
      setError("Hãy nhập tên cho bộ câu hỏi.");
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.prompt.trim()) {
        setActiveIndex(i);
        setError(`Câu hỏi #${i + 1} chưa có nội dung.`);
        return;
      }
      if (!q.options.some((o) => o.isCorrect)) {
        setActiveIndex(i);
        setError(`Câu hỏi #${i + 1} cần đánh dấu ít nhất 1 đáp án đúng.`);
        return;
      }
      if (q.type === "image_reveal" && !q.media_url.trim()) {
        setActiveIndex(i);
        setError(`Câu hỏi Lật ô #${i + 1} cần chọn hoặc tải lên một hình ảnh.`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        cover_image_url:
          questions.find((q) => q.media_url.trim())?.media_url.trim() || null,
        is_public: visibility === "company",
        department,
        visibility,
        questions: questions.map((q, idx) => ({
          order_index: idx,
          type: q.type,
          prompt: q.prompt.trim(),
          media_url: q.media_url.trim() || null,
          time_limit: q.time_limit,
          points: q.points,
          explanation: q.explanation.trim(),
          config:
            q.type === "image_reveal"
              ? {
                  options: q.options,
                  gridSize: q.gridSize,
                  revealPattern: q.revealPattern,
                  coverColor: q.coverColor,
                }
              : q.type === "multi_select"
              ? {
                  options: q.options,
                  partialCredit: q.partialCredit,
                }
              : { options: q.options },
        })),
      };

      const res = await fetch(
        quizId ? `/api/quizzes/${quizId}` : "/api/quizzes",
        {
          method: quizId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lưu bộ câu hỏi thất bại.");

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã có lỗi xảy ra.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Quay lại
            </Link>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Đặt tên bộ câu hỏi..."
              className="w-56 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-extrabold text-slate-900 outline-none focus:border-violet-500 focus:bg-white sm:w-80"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              title="Tải file CSV mẫu để soạn câu hỏi trong Excel"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" />
              File CSV mẫu
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100">
              <Upload className="h-3.5 w-3.5" />
              Import CSV / Excel
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleImportCsv}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-violet-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? "Đang lưu..." : "Lưu bộ câu hỏi"}
            </button>
          </div>
        </div>
      </header>

      {error ? (
        <div className="mx-auto mt-4 max-w-7xl px-4 sm:px-6">
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
            {error}
          </div>
        </div>
      ) : null}

      {importNotice ? (
        <div className="mx-auto mt-4 max-w-7xl px-4 sm:px-6">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
            <FileSpreadsheet className="h-4 w-4 shrink-0" />
            {importNotice}
          </div>
        </div>
      ) : null}

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-12 sm:px-6">
        {/* Left Sidebar */}
        <aside className="space-y-4 lg:col-span-4 xl:col-span-3">
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-500 uppercase">
                Phòng ban / Chủ đề
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800"
              >
                {COMPANY_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-500 uppercase">
                Quyền truy cập nội bộ
              </label>
              <select
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as "private" | "company")
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800"
              >
                <option value="company">Chia sẻ toàn công ty (đồng nghiệp dùng lại được)</option>
                <option value="private">Riêng tư (chỉ mình tôi thấy)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-500 uppercase">
                Mô tả ngắn
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Chủ đề, đối tượng người chơi..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-700 outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            {questions.map((q, idx) => {
              const meta = QUESTION_TYPE_REGISTRY[q.type];
              const isSelected = idx === activeIndex;
              return (
                <div
                  key={q.localId}
                  onClick={() => setActiveIndex(idx)}
                  className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                    isSelected
                      ? "border-violet-600 bg-white shadow-md ring-2 ring-violet-200"
                      : "border-slate-200 bg-white/80 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-slate-400">
                      CÂU {idx + 1}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                    >
                      {meta.shortLabel}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs font-bold text-slate-800">
                    {q.prompt || "(Chưa nhập nội dung câu hỏi)"}
                  </p>

                  <div className="mt-2.5 flex items-center justify-end gap-1 border-t border-slate-100 pt-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveQuestion(idx, -1);
                      }}
                      disabled={idx === 0}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                      title="Lên trên"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveQuestion(idx, 1);
                      }}
                      disabled={idx === questions.length - 1}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                      title="Xuống dưới"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        duplicateQuestion(idx);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      title="Nhân bản"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteQuestion(idx);
                      }}
                      disabled={questions.length <= 1}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                      title="Xóa câu"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => addQuestion("image_reveal")}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-violet-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm Lật ô ảnh
            </button>
            <button
              type="button"
              onClick={() => addQuestion("single_choice")}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm Trắc nghiệm
            </button>
          </div>
        </aside>

        {/* Main Editor Area */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-8 xl:col-span-9">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-extrabold text-slate-900">
              Chỉnh sửa Câu {activeIndex + 1} / {questions.length}
            </h2>
          </div>
          <QuestionEditorForm
            question={activeQuestion}
            onChange={updateQuestion}
          />
        </section>
      </div>
    </div>
  );
}
