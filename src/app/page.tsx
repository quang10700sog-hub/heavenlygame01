import Link from "next/link";
import {
  CheckCircle2,
  CheckSquare,
  Grid3X3,
  Layers,
  Music,
  Play,
  Radio,
  Sparkles,
  ToggleLeft,
  Trophy,
} from "lucide-react";
import { JoinCard } from "@/components/game/JoinCard";
import { getCompanySettings } from "@/lib/company/settings";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    icon: Grid3X3,
    title: "Lật ô hình ảnh 3D",
    desc: "Ảnh bị che lưới 3×3, 4×4 hoặc 5×5 và mở dần từng ô (xoắn ốc, ngẫu nhiên, từ trên xuống). Đoán càng sớm điểm càng cao!",
    color: "bg-violet-500/20 text-violet-300 border-violet-400/30",
  },
  {
    icon: Music,
    title: "Nhạc nền kiểu Kahoot!",
    desc: "3 phong cách nhạc nền tự đổi theo từng pha (Phòng chờ, Đếm ngược tăng tốc 5 giây cuối, Bục vinh quang) + hỗ trợ MP3 riêng.",
    color: "bg-amber-500/20 text-amber-300 border-amber-400/30",
  },
  {
    icon: Radio,
    title: "Live Realtime 200+ người",
    desc: "Host chiếu mã PIN + QR Code quét vào ngay, phát Broadcast tức thì không nghẽn API, biểu đồ đáp án và Podium vinh quang.",
    color: "bg-rose-500/20 text-rose-300 border-rose-400/30",
  },
  {
    icon: Layers,
    title: "Thư viện Công ty & Solo",
    desc: "Nhiều phòng ban cùng tạo & chia sẻ đề dưới sự duyệt của Admin, hỗ trợ Import CSV/Excel và xuất báo cáo Excel.",
    color: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
  },
];

export default async function HomePage() {
  const company = await getCompanySettings();

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 text-white">
      {/* Top Navbar */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-2xl font-black tracking-tight">
          {company.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={company.logo_url}
              alt={company.company_name}
              className="h-10 max-w-[160px] rounded-xl bg-white/95 object-contain p-1 shadow-lg"
            />
          ) : (
            <span
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-slate-950 shadow-lg"
              style={{
                background: `linear-gradient(135deg, #fbbf24, ${company.primary_color})`,
              }}
            >
              <Sparkles className="h-6 w-6 text-white" />
            </span>
          )}
          <span>{company.company_name}</span>
        </Link>

        <nav className="flex items-center gap-2.5 sm:gap-3">
          <Link
            href="/demo"
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/40 bg-amber-400/15 px-3.5 py-2 text-xs font-extrabold text-amber-200 transition hover:bg-amber-400/25 sm:text-sm"
          >
            <Play className="h-4 w-4" />
            Chơi thử Demo
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-violet-950 shadow-md transition hover:bg-violet-50 sm:text-sm"
          >
            Host Studio
          </Link>
        </nav>
      </header>

      {/* Hero Section */}
      <main className="mx-auto max-w-6xl px-4 pt-6 pb-20 sm:px-6 lg:pt-12">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/15 px-4 py-1.5 text-xs font-bold text-violet-200">
              <Trophy className="h-4 w-4 text-amber-300" />
              Nền tảng Quiz Nội Bộ • Kahoot! &amp; Wayground Style
            </div>

            <h1 className="text-4xl leading-tight font-black tracking-tight sm:text-5xl lg:text-6xl">
              Quiz tương tác{" "}
              <span className="bg-gradient-to-r from-amber-300 via-rose-300 to-sky-300 bg-clip-text text-transparent">
                sống động &amp; Lật ô hình ảnh
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-indigo-200 sm:text-lg">
              Quét QR hoặc nhập mã PIN 6 số là vào chơi ngay — không cần đăng nhập. Hỗ trợ{" "}
              <strong className="text-white">Lật ô hình ảnh 3D</strong>, nhạc nền sôi động kiểu Kahoot,
              Live Realtime cho 200+ người và chế độ tự luyện Solo.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/demo"
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-3.5 text-base font-black text-slate-950 shadow-xl transition hover:brightness-110"
              >
                <Play className="h-5 w-5 fill-slate-950" />
                Chơi thử Demo (có Nhạc &amp; Lật Ô)
              </Link>
              <Link
                href="/auth/signup"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-6 py-3.5 text-base font-bold text-white backdrop-blur transition hover:bg-white/20"
              >
                Đăng ký tài khoản tạo đề
              </Link>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 text-xs font-bold text-indigo-200">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
                <Grid3X3 className="h-3.5 w-3.5 text-violet-300" />
                Lật ô hình ảnh 3D
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-sky-300" />
                Trắc nghiệm
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
                <CheckSquare className="h-3.5 w-3.5 text-amber-300" />
                Chọn nhiều đáp án
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
                <ToggleLeft className="h-3.5 w-3.5 text-emerald-300" />
                Đúng / Sai
              </span>
            </div>
          </div>

          <div className="flex justify-center lg:col-span-5 lg:justify-end">
            <JoinCard />
          </div>
        </div>

        <section className="mt-20 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="rounded-3xl border border-white/15 bg-white/5 p-6 backdrop-blur transition hover:bg-white/10"
            >
              <div
                className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl border ${f.color}`}
              >
                <f.icon className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-extrabold text-white">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-indigo-200/90">
                {f.desc}
              </p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
