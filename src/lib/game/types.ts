export type QuestionType =
  | "single_choice"
  | "multi_select"
  | "true_false"
  | "image_reveal";

export type RevealPattern =
  | "random"
  | "spiral_out"
  | "spiral_in"
  | "top_to_bottom";

export type GridSize = 3 | 4 | 5;

export interface QuestionOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface PlayerQuestionOption {
  id: string;
  text: string;
}

export interface SingleChoiceConfig {
  options: QuestionOption[];
}

export interface MultiSelectConfig {
  options: QuestionOption[];
  partialCredit: boolean;
}

export interface TrueFalseConfig {
  options: QuestionOption[]; // Exactly 2 options: "Đúng" and "Sai"
}

export interface ImageRevealConfig {
  options: QuestionOption[];
  gridSize: GridSize;
  revealPattern: RevealPattern;
  coverColor: string;
}

export type QuestionConfig =
  | SingleChoiceConfig
  | MultiSelectConfig
  | TrueFalseConfig
  | ImageRevealConfig;

export interface QuestionRecord {
  id: string;
  quiz_id: string;
  order_index: number;
  type: QuestionType;
  prompt: string;
  media_url: string | null;
  time_limit: number;
  points: number;
  explanation: string;
  config: QuestionConfig;
}

/**
 * Answer-stripped question payload sent to players during active rounds.
 */
export interface PlayerQuestion {
  id: string;
  order_index: number;
  type: QuestionType;
  prompt: string;
  media_url: string | null;
  time_limit: number;
  points: number;
  options: PlayerQuestionOption[];
  multiSelect?: {
    partialCredit: boolean;
  };
  imageReveal?: {
    gridSize: GridSize;
    revealPattern: RevealPattern;
    coverColor: string;
  };
}

export interface QuizRecord {
  id: string;
  host_id: string;
  title: string;
  description: string;
  cover_image_url: string | null;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export type GameMode = "live" | "async";

export type SessionStatus =
  | "lobby"
  | "question_intro"
  | "question_active"
  | "question_reveal"
  | "leaderboard"
  | "finished";

export interface SessionSettings {
  showQuestionsOnPlayerDevice: boolean;
}

export interface GameSessionRecord {
  id: string;
  quiz_id: string;
  host_id: string;
  pin: string;
  mode: GameMode;
  status: SessionStatus;
  current_question_index: number;
  question_started_at: string | null;
  reveal_seed: number;
  settings: SessionSettings;
  created_at: string;
  ended_at: string | null;
}

export interface SessionPlayerRecord {
  id: string;
  session_id: string;
  nickname: string;
  avatar: string;
  score: number;
  streak: number;
  current_question_index: number;
  finished_at: string | null;
  joined_at: string;
}

export interface AnswerPayload {
  optionIds: string[];
}

export interface GradingResult {
  isCorrect: boolean;
  pointsAwarded: number;
  correctOptionIds: string[];
  explanation: string;
  tilesRemaining: number | null;
  newStreak: number;
  newTotalScore: number;
}

export const AVATAR_CHOICES = [
  "🦊",
  "🐼",
  "🦁",
  "🐸",
  "🦄",
  "🐙",
  "🚀",
  "⚡",
  "🎮",
  "🌟",
  "🐉",
  "🦉",
] as const;

export const ANSWER_STYLES = [
  {
    bg: "bg-rose-500 hover:bg-rose-600 active:bg-rose-700",
    border: "border-rose-700",
    ring: "ring-rose-300",
    badge: "bg-rose-700/50",
    shape: "▲",
    label: "A",
  },
  {
    bg: "bg-sky-500 hover:bg-sky-600 active:bg-sky-700",
    border: "border-sky-700",
    ring: "ring-sky-300",
    badge: "bg-sky-700/50",
    shape: "◆",
    label: "B",
  },
  {
    bg: "bg-amber-500 hover:bg-amber-600 active:bg-amber-700",
    border: "border-amber-700",
    ring: "ring-amber-300",
    badge: "bg-amber-700/50",
    shape: "●",
    label: "C",
  },
  {
    bg: "bg-emerald-500 hover:bg-emerald-600 active:bg-emerald-700",
    border: "border-emerald-700",
    ring: "ring-emerald-300",
    badge: "bg-emerald-700/50",
    shape: "■",
    label: "D",
  },
] as const;
