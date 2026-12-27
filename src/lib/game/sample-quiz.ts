import type { QuestionRecord } from "./types";

export const SAMPLE_IMAGES = [
  {
    label: "Tháp Eiffel (Paris)",
    url: "/samples/eiffel-tower.svg",
  },
  {
    label: "Vịnh Hạ Long (Việt Nam)",
    url: "/samples/ha-long-bay.svg",
  },
  {
    label: "Sao Thổ (Hệ Mặt Trời)",
    url: "/samples/saturn-planet.svg",
  },
] as const;

export const DEMO_QUIZ = {
  id: "demo-quiz-splay",
  title: "Thử thách S_Play — Lật ô & Kiến thức đa dạng",
  description:
    "Bộ câu hỏi trải nghiệm đủ 4 dạng: Lật ô hình ảnh 3D, Trắc nghiệm, Đúng/Sai và Chọn nhiều đáp án.",
  questions: [
    {
      id: "demo-q-1",
      quiz_id: "demo-quiz-splay",
      order_index: 0,
      type: "image_reveal",
      prompt: "Lật ô đoán địa danh: Công trình biểu tượng nào đang ẩn sau các ô vuông?",
      media_url: "/samples/eiffel-tower.svg",
      time_limit: 20,
      points: 1000,
      explanation:
        "Tháp Eiffel (Paris, Pháp) được hoàn thành năm 1889 cho Triển lãm Thế giới. Đoán càng sớm khi còn nhiều ô ẩn, bạn nhận càng nhiều điểm thưởng!",
      config: {
        gridSize: 4,
        revealPattern: "spiral_out",
        coverColor: "#4f46e5",
        options: [
          { id: "opt-1", text: "Tháp Eiffel (Pháp)", isCorrect: true },
          { id: "opt-2", text: "Tháp Tokyo (Nhật Bản)", isCorrect: false },
          { id: "opt-3", text: "Tháp đồng hồ Big Ben (Anh)", isCorrect: false },
          { id: "opt-4", text: "Tháp nghiêng Pisa (Ý)", isCorrect: false },
        ],
      },
    },
    {
      id: "demo-q-2",
      quiz_id: "demo-quiz-splay",
      order_index: 1,
      type: "single_choice",
      prompt: "Trong Hệ Mặt Trời, hành tinh nào có kích thước lớn nhất?",
      media_url: null,
      time_limit: 15,
      points: 1000,
      explanation:
        "Sao Mộc (Jupiter) là hành tinh lớn nhất trong Hệ Mặt Trời, với khối lượng gấp hơn 2,5 lần tổng khối lượng tất cả các hành tinh khác cộng lại.",
      config: {
        options: [
          { id: "opt-1", text: "Sao Thổ (Saturn)", isCorrect: false },
          { id: "opt-2", text: "Sao Mộc (Jupiter)", isCorrect: true },
          { id: "opt-3", text: "Sao Hải Vương (Neptune)", isCorrect: false },
          { id: "opt-4", text: "Trái Đất (Earth)", isCorrect: false },
        ],
      },
    },
    {
      id: "demo-q-3",
      quiz_id: "demo-quiz-splay",
      order_index: 2,
      type: "image_reveal",
      prompt: "Di sản thiên nhiên nổi tiếng nào của Việt Nam đang dần hiện ra?",
      media_url: "/samples/ha-long-bay.svg",
      time_limit: 20,
      points: 1200,
      explanation:
        "Vịnh Hạ Long (Quảng Ninh) nổi tiếng với hàng nghìn đảo đá vôi kỳ vĩ, Hòn Trống Mái và làn nước xanh ngọc bích.",
      config: {
        gridSize: 3,
        revealPattern: "random",
        coverColor: "#0f766e",
        options: [
          { id: "opt-1", text: "Đảo Phú Quốc", isCorrect: false },
          { id: "opt-2", text: "Vịnh Hạ Long", isCorrect: true },
          { id: "opt-3", text: "Bán đảo Sơn Trà", isCorrect: false },
          { id: "opt-4", text: "Đầm phá Tam Giang", isCorrect: false },
        ],
      },
    },
    {
      id: "demo-q-4",
      quiz_id: "demo-quiz-splay",
      order_index: 3,
      type: "multi_select",
      prompt: "Chọn TẤT CẢ các ngôn ngữ lập trình thường chạy trực tiếp trên trình duyệt web:",
      media_url: null,
      time_limit: 20,
      points: 1000,
      explanation:
        "JavaScript và WebAssembly chạy gốc trên trình duyệt web (TypeScript biên dịch sang JavaScript). Python và Rust không chạy gốc nếu không qua trình biên dịch/WASM.",
      config: {
        partialCredit: true,
        options: [
          { id: "opt-1", text: "JavaScript", isCorrect: true },
          { id: "opt-2", text: "WebAssembly (WASM)", isCorrect: true },
          { id: "opt-3", text: "PostgreSQL", isCorrect: false },
          { id: "opt-4", text: "Bash Shell", isCorrect: false },
        ],
      },
    },
    {
      id: "demo-q-5",
      quiz_id: "demo-quiz-splay",
      order_index: 4,
      type: "true_false",
      prompt: "Đúng hay Sai: Bạch tuộc có tới 3 trái tim và máu có màu xanh lam?",
      media_url: null,
      time_limit: 12,
      points: 1000,
      explanation:
        "Đúng! Bạch tuộc có 2 tim bơm máu qua mang, 1 tim bơm máu đi khắp cơ thể, và máu chứa hemocyanin giàu đồng nên có màu xanh lam.",
      config: {
        options: [
          { id: "opt-true", text: "Đúng", isCorrect: true },
          { id: "opt-false", text: "Sai", isCorrect: false },
        ],
      },
    },
    {
      id: "demo-q-6",
      quiz_id: "demo-quiz-splay",
      order_index: 5,
      type: "image_reveal",
      prompt: "Vòng cuối x1.5 điểm! Hành tinh nào đang lộ dần từ trên xuống?",
      media_url: "/samples/saturn-planet.svg",
      time_limit: 20,
      points: 1500,
      explanation:
        "Sao Thổ (Saturn) nổi tiếng nhất với hệ thống vành đai băng và đá rộng lớn tuyệt đẹp bao quanh.",
      config: {
        gridSize: 4,
        revealPattern: "top_to_bottom",
        coverColor: "#7c3aed",
        options: [
          { id: "opt-1", text: "Sao Hỏa", isCorrect: false },
          { id: "opt-2", text: "Sao Kim", isCorrect: false },
          { id: "opt-3", text: "Sao Thổ", isCorrect: true },
          { id: "opt-4", text: "Sao Thủy", isCorrect: false },
        ],
      },
    },
  ] satisfies QuestionRecord[],
};
