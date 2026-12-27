import {
  CheckCircle2,
  CheckSquare,
  Grid3X3,
  ToggleLeft,
  type LucideIcon,
} from "lucide-react";
import type { QuestionConfig, QuestionType } from "@/lib/game/types";

export interface QuestionTypeMeta {
  type: QuestionType;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  icon: LucideIcon;
  createDefaultConfig: () => QuestionConfig;
  defaultMediaUrl?: string;
}

export const QUESTION_TYPE_REGISTRY: Record<QuestionType, QuestionTypeMeta> = {
  single_choice: {
    type: "single_choice",
    label: "Trắc nghiệm 1 đáp án",
    shortLabel: "Trắc nghiệm",
    description: "2–4 lựa chọn màu sắc, chỉ 1 đáp án đúng (kiểu Kahoot chuẩn).",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
    icon: CheckCircle2,
    createDefaultConfig: () => ({
      options: [
        { id: "opt-1", text: "Đáp án A", isCorrect: true },
        { id: "opt-2", text: "Đáp án B", isCorrect: false },
        { id: "opt-3", text: "Đáp án C", isCorrect: false },
        { id: "opt-4", text: "Đáp án D", isCorrect: false },
      ],
    }),
  },
  image_reveal: {
    type: "image_reveal",
    label: "Lật ô hình ảnh",
    shortLabel: "Lật ô ảnh",
    description:
      "Ảnh được che bởi lưới ô 3D và mở dần từng ô. Đoán đúng càng sớm điểm thưởng càng cao!",
    badgeClass: "bg-violet-100 text-violet-800 border-violet-200",
    icon: Grid3X3,
    defaultMediaUrl: "/samples/eiffel-tower.svg",
    createDefaultConfig: () => ({
      gridSize: 4,
      revealPattern: "spiral_out",
      coverColor: "#4f46e5",
      options: [
        { id: "opt-1", text: "Đáp án 1", isCorrect: true },
        { id: "opt-2", text: "Đáp án 2", isCorrect: false },
        { id: "opt-3", text: "Đáp án 3", isCorrect: false },
        { id: "opt-4", text: "Đáp án 4", isCorrect: false },
      ],
    }),
  },
  multi_select: {
    type: "multi_select",
    label: "Chọn nhiều đáp án",
    shortLabel: "Nhiều đáp án",
    description: "Người chơi chọn tất cả các đáp án đúng, hỗ trợ tính điểm một phần.",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    icon: CheckSquare,
    createDefaultConfig: () => ({
      partialCredit: true,
      options: [
        { id: "opt-1", text: "Lựa chọn đúng 1", isCorrect: true },
        { id: "opt-2", text: "Lựa chọn đúng 2", isCorrect: true },
        { id: "opt-3", text: "Lựa chọn nhiễu 1", isCorrect: false },
        { id: "opt-4", text: "Lựa chọn nhiễu 2", isCorrect: false },
      ],
    }),
  },
  true_false: {
    type: "true_false",
    label: "Đúng / Sai",
    shortLabel: "Đúng / Sai",
    description: "2 khối lựa chọn lớn, phản xạ tốc độ cực nhanh.",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    icon: ToggleLeft,
    createDefaultConfig: () => ({
      options: [
        { id: "opt-true", text: "Đúng", isCorrect: true },
        { id: "opt-false", text: "Sai", isCorrect: false },
      ],
    }),
  },
};

export const QUESTION_TYPE_LIST = Object.values(QUESTION_TYPE_REGISTRY);
