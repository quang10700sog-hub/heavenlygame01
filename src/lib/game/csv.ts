import type { EditableQuestion } from "@/components/question-types/QuestionEditorForm";
import type { QuestionType } from "./types";

/**
 * Generates an Excel-friendly CSV string with UTF-8 BOM so Vietnamese characters
 * open cleanly in Microsoft Excel without encoding issues.
 */
export function toCsvWithBom(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const escapeCell = (val: string | number | null | undefined) => {
    const str = val === null || val === undefined ? "" : String(val);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(","),
    ...rows.map((row) => row.map(escapeCell).join(",")),
  ];

  return "\uFEFF" + lines.join("\r\n");
}

export function downloadCsvFile(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * RFC-4180 compliant CSV parser handling quoted fields, commas, and BOM.
 */
function parseCsvRows(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell.trim());
        cell = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = "";
        i++;
      } else if (ch === "\n") {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.length > 0));
}

export function buildSampleQuizCsv(): string {
  const headers = [
    "type",
    "prompt",
    "option_a",
    "option_b",
    "option_c",
    "option_d",
    "correct",
    "time_limit",
    "points",
    "media_url",
    "explanation",
  ];
  const rows = [
    [
      "single_choice",
      "Công ty chúng ta thành lập vào năm nào?",
      "2018",
      "2019",
      "2020",
      "2021",
      "B",
      "20",
      "1000",
      "",
      "Ghi chú giải thích hiển thị sau khi công bố đáp án.",
    ],
    [
      "multi_select",
      "Chọn TẤT CẢ các giá trị cốt lõi của công ty:",
      "Tận tâm",
      "Đổi mới",
      "Chậm trễ",
      "Minh bạch",
      "A|B|D",
      "25",
      "1000",
      "",
      "Có thể dùng dấu | để chọn nhiều đáp án đúng (VD: A|B|D).",
    ],
    [
      "true_false",
      "Nhân viên được nghỉ phép năm nguyên lương theo quy định?",
      "Đúng",
      "Sai",
      "",
      "",
      "A",
      "15",
      "1000",
      "",
      "Đúng theo chính sách nhân sự.",
    ],
    [
      "image_reveal",
      "Đoán địa danh đang lật dần từng ô:",
      "Tháp Eiffel",
      "Vịnh Hạ Long",
      "Đỉnh Fansipan",
      "Cầu Rồng",
      "B",
      "20",
      "1200",
      "/samples/ha-long-bay.svg",
      "Ảnh lật ô 4x4 mặc định.",
    ],
  ];
  return toCsvWithBom(headers, rows);
}

export function parseQuizCsv(csvText: string): {
  questions: EditableQuestion[];
  errors: string[];
} {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return {
      questions: [],
      errors: ["File CSV trống hoặc chỉ có dòng tiêu đề."],
    };
  }

  const header = rows[0].map((h) => h.toLowerCase().trim());
  const col = (name: string, fallbackIdx: number) => {
    const found = header.indexOf(name);
    return found >= 0 ? found : fallbackIdx;
  };

  const idxType = col("type", 0);
  const idxPrompt = col("prompt", 1);
  const idxA = col("option_a", 2);
  const idxB = col("option_b", 3);
  const idxC = col("option_c", 4);
  const idxD = col("option_d", 5);
  const idxCorrect = col("correct", 6);
  const idxTime = col("time_limit", 7);
  const idxPoints = col("points", 8);
  const idxMedia = col("media_url", 9);
  const idxExplain = col("explanation", 10);

  const questions: EditableQuestion[] = [];
  const errors: string[] = [];

  for (let r = 1; r < rows.length; r++) {
    const line = rows[r];
    const rawType = (line[idxType] || "single_choice").toLowerCase();
    const prompt = line[idxPrompt] || "";
    if (!prompt) {
      errors.push(`Dòng ${r + 1}: Thiếu nội dung câu hỏi (prompt).`);
      continue;
    }

    const validTypes: QuestionType[] = [
      "single_choice",
      "multi_select",
      "true_false",
      "image_reveal",
    ];
    const type: QuestionType = validTypes.includes(rawType as QuestionType)
      ? (rawType as QuestionType)
      : "single_choice";

    const rawCorrect = (line[idxCorrect] || "A")
      .toUpperCase()
      .split(/[|,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const correctIndices = new Set<number>();
    for (const token of rawCorrect) {
      if (token === "A" || token === "1" || token === "ĐÚNG" || token === "TRUE")
        correctIndices.add(0);
      if (token === "B" || token === "2" || token === "SAI" || token === "FALSE")
        correctIndices.add(1);
      if (token === "C" || token === "3") correctIndices.add(2);
      if (token === "D" || token === "4") correctIndices.add(3);
    }
    if (correctIndices.size === 0) correctIndices.add(0);

    const rawOpts =
      type === "true_false"
        ? [line[idxA] || "Đúng", line[idxB] || "Sai"]
        : [line[idxA], line[idxB], line[idxC], line[idxD]].filter(
            (v) => v && v.length > 0
          );

    if (rawOpts.length < 2) {
      errors.push(`Dòng ${r + 1}: Cần ít nhất 2 phương án trả lời (option_a, option_b).`);
      continue;
    }

    const options = rawOpts.map((text, idx) => ({
      id: `opt-${idx + 1}`,
      text,
      isCorrect: correctIndices.has(idx),
    }));
    if (!options.some((o) => o.isCorrect)) {
      options[0].isCorrect = true;
    }

    const timeLimit = Math.min(
      180,
      Math.max(5, Number.parseInt(line[idxTime] || "20", 10) || 20)
    );
    const points = Math.min(
      5000,
      Math.max(0, Number.parseInt(line[idxPoints] || "1000", 10) || 1000)
    );
    const mediaUrl =
      line[idxMedia] ||
      (type === "image_reveal" ? "/samples/eiffel-tower.svg" : "");

    questions.push({
      localId: `csv-${Date.now()}-${r}`,
      type,
      prompt,
      media_url: mediaUrl,
      time_limit: timeLimit,
      points,
      explanation: line[idxExplain] || "",
      options,
      partialCredit: true,
      gridSize: 4,
      revealPattern: "spiral_out",
      coverColor: "#4f46e5",
    });
  }

  return { questions, errors };
}
