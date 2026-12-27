import { z } from "zod";
import type { PlayerQuestion, QuestionRecord } from "./types";

export const questionOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1, "Nội dung đáp án không được trống").max(200),
  isCorrect: z.boolean(),
});

export const questionInputSchema = z.object({
  id: z.string().optional(),
  order_index: z.number().int().min(0),
  type: z.enum(["single_choice", "multi_select", "true_false", "image_reveal"]),
  prompt: z.string().min(1, "Nội dung câu hỏi không được trống").max(400),
  media_url: z.string().nullable().optional(),
  time_limit: z.number().int().min(5).max(180).default(20),
  points: z.number().int().min(0).max(5000).default(1000),
  explanation: z.string().max(600).default(""),
  config: z.object({
    options: z.array(questionOptionSchema).min(2).max(4),
    partialCredit: z.boolean().optional(),
    gridSize: z.union([z.literal(3), z.literal(4), z.literal(5)]).optional(),
    revealPattern: z
      .enum(["random", "spiral_out", "spiral_in", "top_to_bottom"])
      .optional(),
    coverColor: z.string().optional(),
  }),
});

export const quizSaveSchema = z.object({
  title: z.string().min(1, "Tên bộ câu hỏi không được trống").max(160),
  description: z.string().max(600).default(""),
  cover_image_url: z.string().nullable().optional(),
  is_public: z.boolean().default(false),
  department: z.string().trim().min(1).max(60).default("Chung"),
  visibility: z.enum(["private", "company"]).default("company"),
  questions: z.array(questionInputSchema).min(1, "Cần ít nhất 1 câu hỏi"),
});

export const joinSessionSchema = z.object({
  pin: z.string().regex(/^\d{6}$/, "Mã PIN phải gồm đúng 6 chữ số"),
  nickname: z
    .string()
    .trim()
    .min(1, "Hãy nhập biệt danh của bạn")
    .max(24, "Biệt danh tối đa 24 ký tự"),
  avatar: z.string().min(1).max(8).default("🦊"),
});

export const submitAnswerSchema = z.object({
  pin: z.string().regex(/^\d{6}$/),
  questionId: z.string().uuid(),
  optionIds: z.array(z.string().min(1)).min(1, "Hãy chọn ít nhất 1 đáp án"),
  elapsedMs: z.number().int().min(0).max(300000).optional(),
});

/**
 * Strips `isCorrect` flags and `explanation` so players cannot inspect
 * answers in network responses before submission or reveal.
 */
export function toPlayerQuestion(q: QuestionRecord): PlayerQuestion {
  const cfg = q.config as {
    options?: Array<{ id: string; text: string; isCorrect: boolean }>;
    partialCredit?: boolean;
    gridSize?: 3 | 4 | 5;
    revealPattern?: "random" | "spiral_out" | "spiral_in" | "top_to_bottom";
    coverColor?: string;
  };

  const safeOptions = (cfg.options ?? []).map((o) => ({
    id: o.id,
    text: o.text,
  }));

  const base: PlayerQuestion = {
    id: q.id,
    order_index: q.order_index,
    type: q.type,
    prompt: q.prompt,
    media_url: q.media_url,
    time_limit: q.time_limit,
    points: q.points,
    options: safeOptions,
  };

  if (q.type === "multi_select") {
    base.multiSelect = { partialCredit: cfg.partialCredit ?? true };
  }

  if (q.type === "image_reveal") {
    base.imageReveal = {
      gridSize: cfg.gridSize ?? 4,
      revealPattern: cfg.revealPattern ?? "random",
      coverColor: cfg.coverColor ?? "#4f46e5",
    };
  }

  return base;
}
