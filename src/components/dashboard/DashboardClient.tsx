"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Building2,
  ClipboardCopy,
  Copy,
  Edit3,
  Globe,
  Lock,
  LogOut,
  Play,
  Plus,
  Radio,
  Shield,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  COMPANY_DEPARTMENTS,
  type CompanySettings,
} from "@/lib/company/settings";

interface QuizSummary {
  id: string;
  hostId: string;
  isOwner: boolean;
  creatorName: string;
  title: string;
  description: string;
  cover_image_url: string | null;
  department: string;
  visibility: "private" | "company";
  updated_at: string;
  questionCount: number;
}

interface SessionSummary {
  id: string;
  pin: string;
  mode: "live" | "async";
  status: string;
  created_at: string;
  quizTitle: string;
  playerCount: number;
}

interface DashboardClientProps {
  currentUserId: string;
  displayName: string;
  email: string;
  role: "admin" | "creator";
  pendingUsersCount: number;
  companySettings: CompanySettings;
  initialQuizzes: QuizSummary[];
  initialSessions: SessionSummary[];
}

export function DashboardClient({
  currentUserId,
  displayName,
  email,
  role,
  pendingUsersCount,
  companySettings,
  initialQuizzes,
  initialSessions,
}: DashboardClientProps) {
  const router = useRouter();
  const [quizzes, setQuizzes] = useState(initialQuizzes);
  const [activeTab, setActiveTab] = useState<"mine" | "company">("mine");
  const [deptFilter, setDeptFilter] = useState<string>("Tất cả");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [asyncLinkToast, setAsyncLinkToast] = useState<{
    pin: string;
    url: string;
  } | null>(null);

  const visibleQuizzes = useMemo(() => {
    const byTab =
      activeTab === "mine"
        ? quizzes.filter((q) => q.hostId === currentUserId)
        : quizzes.filter((q) => q.visibility === "company");

    if (deptFilter === "Tất cả") return byTab;
    return byTab.filter((q) => q.department === deptFilter);
  }, [quizzes, activeTab, currentUserId, deptFilter]);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  const handleSeedSample = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/quizzes/seed-sample", { method: "POST" });
      if (res.ok) {
        router.refresh();
        window.location.reload();
      }
    } finally {
      setSeeding(false);
    }
  };

  const handleCloneQuiz = async (id: string) => {
    setBusyId(`clone-${id}`);
    try {
      const res = await fetch(`/api/quizzes/${id}/clone`, { method: "POST" });
      const data = await res.json();
      if (res.ok && data.id) {
        router.push(`/dashboard/quizzes/${data.id}/edit`);
      } else {
        alert(data.error || "Không thể nhân bản bộ câu hỏi.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteQuiz = async (id: string) => {
    if (!confirm("Bạn chắc chắn muốn xóa bộ câu hỏi này?")) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/quizzes/${id}`, { method: "DELETE" });
      if (res.ok) {
        setQuizzes((prev) => prev.filter((q) => q.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleStartSession = async (quizId: string, mode: "live" | "async") => {
    setBusyId(`${quizId}-${mode}`);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quizId, mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Không thể mở phiên chơi.");
        return;
      }

      if (mode === "live") {
        router.push(`/host/${data.session.pin}`);
      } else {
        const url = `${window.location.origin}/solo/${data.session.pin}`;
        setAsyncLinkToast({ pin: data.session.pin, url });
        navigator.clipboard?.writeText(url).catch(() => {});
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2 text-lg font-black text-violet-700"
            >
              {companySettings.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={companySettings.logo_url}
                  alt={companySettings.company_name}
                  className="h-8 max-w-[120px] rounded-lg object-contain"
                />
              ) : (
                <Sparkles className="h-5 w-5" />
              )}
              <span>{companySettings.company_name}</span>
            </Link>
            <span className="hidden rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-bold text-violet-700 sm:inline">
              Host Studio
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {role === "admin" ? (
              <Link
                href="/dashboard/admin"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
              >
                <Shield className="h-3.5 w-3.5 text-amber-400" />
                Quản trị Admin
                {pendingUsersCount > 0 ? (
                  <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                    {pendingUsersCount}
                  </span>
                ) : null}
              </Link>
            ) : null}

            <div className="hidden text-right sm:block">
              <div className="text-sm font-bold text-slate-900">{displayName}</div>
              <div className="text-xs text-slate-500">{email}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        {asyncLinkToast ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950 shadow-sm">
            <div>
              <p className="text-sm font-extrabold">
                Đã tạo bài tập Solo! Mã PIN:{" "}
                <span className="font-mono text-lg">{asyncLinkToast.pin}</span>
              </p>
              <p className="text-xs text-emerald-800">
                Link chia sẻ (đã sao chép): {asyncLinkToast.url}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/solo/${asyncLinkToast.pin}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Play className="h-3.5 w-3.5" />
                Mở thử bài tập
              </Link>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(asyncLinkToast.url)}
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                Copy link
              </button>
            </div>
          </div>
        ) : null}

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">
              Thư viện Quiz Nội Bộ
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Tạo đề mới, nhập hàng loạt từ CSV/Excel, hoặc dùng lại bộ đề chia sẻ của đồng nghiệp.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSeedSample}
              disabled={seeding}
              className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm font-bold text-violet-700 transition hover:bg-violet-100 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {seeding ? "Đang tạo mẫu..." : "Tạo Quiz mẫu (Lật ô)"}
            </button>
            <Link
              href="/dashboard/quizzes/new"
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-violet-700"
            >
              <Plus className="h-4 w-4" />
              Tạo Quiz mới
            </Link>
          </div>
        </div>

        {/* Library Tabs & Department Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setActiveTab("mine")}
              className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                activeTab === "mine"
                  ? "bg-violet-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Bộ đề của tôi ({quizzes.filter((q) => q.hostId === currentUserId).length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("company")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                activeTab === "company"
                  ? "bg-violet-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Thư viện Công ty ({quizzes.filter((q) => q.visibility === "company").length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {["Tất cả", ...COMPANY_DEPARTMENTS].map((dept) => (
              <button
                key={dept}
                type="button"
                onClick={() => setDeptFilter(dept)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  deptFilter === dept
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                }`}
              >
                {dept}
              </button>
            ))}
          </div>
        </div>

        {/* Quiz Grid */}
        {visibleQuizzes.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-violet-400" />
            <h2 className="mt-3 text-lg font-extrabold text-slate-900">
              Chưa có bộ câu hỏi nào ở mục này
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Tạo mới ngay hoặc chuyển sang tab Thư viện Công ty để dùng lại bộ đề đồng nghiệp đã chia sẻ.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleQuizzes.map((quiz) => (
              <div
                key={quiz.id}
                className="flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
              >
                <div className="relative h-36 bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600">
                  {quiz.cover_image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={quiz.cover_image_url}
                      alt={quiz.title}
                      className="h-full w-full object-cover opacity-90"
                    />
                  ) : null}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-800 shadow">
                      {quiz.department}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/70 px-2 py-0.5 text-[10px] font-bold text-white">
                      {quiz.visibility === "company" ? (
                        <>
                          <Globe className="h-3 w-3 text-emerald-300" />
                          Công ty
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3 text-amber-300" />
                          Riêng tư
                        </>
                      )}
                    </span>
                  </div>
                  <div className="absolute right-3 bottom-3 rounded-full bg-slate-950/75 px-3 py-1 text-xs font-bold text-white backdrop-blur">
                    {quiz.questionCount} câu hỏi
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h3 className="line-clamp-1 text-lg font-extrabold text-slate-900">
                    {quiz.title}
                  </h3>
                  <p className="mt-0.5 text-[11px] font-semibold text-violet-600">
                    Tạo bởi: {quiz.creatorName}
                  </p>
                  <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-500">
                    {quiz.description || "Không có mô tả."}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busyId === `${quiz.id}-live`}
                      onClick={() => handleStartSession(quiz.id, "live")}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-violet-700 disabled:opacity-50"
                    >
                      <Radio className="h-3.5 w-3.5" />
                      Mở phòng Live
                    </button>
                    <button
                      type="button"
                      disabled={busyId === `${quiz.id}-async`}
                      onClick={() => handleStartSession(quiz.id, "async")}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Giao bài Solo
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                    {quiz.isOwner ? (
                      <>
                        <Link
                          href={`/dashboard/quizzes/${quiz.id}/edit`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-violet-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Chỉnh sửa
                        </Link>
                        <button
                          type="button"
                          disabled={busyId === quiz.id}
                          onClick={() => handleDeleteQuiz(quiz.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-rose-500 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Xóa
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === `clone-${quiz.id}`}
                        onClick={() => handleCloneQuiz(quiz.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-700 hover:underline disabled:opacity-50"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {busyId === `clone-${quiz.id}`
                          ? "Đang nhân bản..."
                          : "Nhân bản về kho của tôi để sửa"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Recent Game Sessions & Reports */}
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900">
            Phiên chơi &amp; Báo cáo gần đây
          </h2>
          {initialSessions.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              Chưa có phiên chơi nào. Hãy bấm &ldquo;Mở phòng Live&rdquo; hoặc &ldquo;Giao bài Solo&rdquo; ở trên để bắt đầu!
            </p>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-3">Bộ câu hỏi</th>
                      <th className="px-4 py-3">Mã PIN</th>
                      <th className="px-4 py-3">Chế độ</th>
                      <th className="px-4 py-3">Người chơi</th>
                      <th className="px-4 py-3 text-right">Hành động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {initialSessions.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-bold text-slate-900">
                          {s.quizTitle}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-violet-700">
                          {s.pin}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              s.mode === "live"
                                ? "bg-violet-100 text-violet-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {s.mode === "live" ? "Live Realtime" : "Solo / Bài tập"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 text-slate-600">
                            <Users className="h-3.5 w-3.5" />
                            {s.playerCount}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {s.mode === "live" && s.status !== "finished" ? (
                              <Link
                                href={`/host/${s.pin}`}
                                className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-700"
                              >
                                Điều khiển
                              </Link>
                            ) : null}
                            <Link
                              href={`/dashboard/reports/${s.id}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                            >
                              <BarChart3 className="h-3.5 w-3.5" />
                              Báo cáo
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
