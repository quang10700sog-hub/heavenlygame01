"use client";

import { Download } from "lucide-react";
import { downloadCsvFile, toCsvWithBom } from "@/lib/game/csv";

interface PlayerExportRow {
  rank: number;
  nickname: string;
  correctCount: number;
  totalQuestions: number;
  accuracyPct: number;
  score: number;
}

interface QuestionExportRow {
  order: number;
  prompt: string;
  typeLabel: string;
  correctCount: number;
  totalAnswers: number;
  accuracyPct: number;
  avgTimeSec: string;
  avgTilesRemaining: string;
}

export function ExportReportButton({
  pin,
  quizTitle,
  playerRows,
  questionRows,
}: {
  pin: string;
  quizTitle: string;
  playerRows: PlayerExportRow[];
  questionRows: QuestionExportRow[];
}) {
  const safeSlug = quizTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 32) || "quiz";

  const exportPlayers = () => {
    const csv = toCsvWithBom(
      ["Hạng", "Tên người chơi", "Số câu đúng", "Tổng số câu", "Tỷ lệ đúng (%)", "Tổng điểm"],
      playerRows.map((p) => [
        p.rank,
        p.nickname,
        p.correctCount,
        p.totalQuestions,
        `${p.accuracyPct}%`,
        p.score,
      ])
    );
    downloadCsvFile(`bao-cao-nguoi-choi-${safeSlug}-${pin}.csv`, csv);
  };

  const exportQuestions = () => {
    const csv = toCsvWithBom(
      [
        "STT",
        "Nội dung câu hỏi",
        "Loại câu hỏi",
        "Số lượt đúng",
        "Tổng lượt trả lời",
        "Tỷ lệ đúng (%)",
        "Thời gian TB (giây)",
        "Số ô ẩn TB (Lật ô)",
      ],
      questionRows.map((q) => [
        q.order,
        q.prompt,
        q.typeLabel,
        q.correctCount,
        q.totalAnswers,
        `${q.accuracyPct}%`,
        q.avgTimeSec,
        q.avgTilesRemaining,
      ])
    );
    downloadCsvFile(`bao-cao-cau-hoi-${safeSlug}-${pin}.csv`, csv);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={exportPlayers}
        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
      >
        <Download className="h-3.5 w-3.5" />
        Xuất Excel Bảng điểm
      </button>
      <button
        type="button"
        onClick={exportQuestions}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-100"
      >
        <Download className="h-3.5 w-3.5" />
        Xuất Excel Theo câu hỏi
      </button>
    </div>
  );
}
