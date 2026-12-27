"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, LogOut, Play, ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function PendingApprovalCard({
  status,
  email,
  displayName,
}: {
  status: "pending" | "rejected";
  email: string;
  displayName: string;
}) {
  const router = useRouter();

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 px-4 py-12">
      <div className="w-full max-w-lg rounded-3xl border border-white/15 bg-white p-8 text-center shadow-2xl">
        <div
          className={`mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl ${
            status === "rejected"
              ? "bg-rose-100 text-rose-600"
              : "bg-amber-100 text-amber-600"
          }`}
        >
          {status === "rejected" ? (
            <ShieldAlert className="h-7 w-7" />
          ) : (
            <Clock className="h-7 w-7" />
          )}
        </div>

        <h1 className="text-2xl font-black text-slate-900">
          {status === "rejected"
            ? "Tài khoản chưa được phê duyệt"
            : "Đang chờ Admin công ty phê duyệt"}
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Xin chào <strong>{displayName}</strong> ({email}).{" "}
          {status === "rejected"
            ? "Yêu cầu quyền tạo đề nội bộ của bạn hiện đang bị từ chối hoặc tạm khóa. Vui lòng liên hệ Admin công ty nếu có nhầm lẫn."
            : "Vì đây là hệ thống quiz nội bộ công ty, tài khoản tạo đề mới cần Admin phê duyệt trước khi bạn có thể tạo câu hỏi và mở phòng chơi."}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-700"
          >
            <Play className="h-4 w-4" />
            Vào chơi bằng mã PIN
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            Đăng xuất
          </button>
        </div>
      </div>
    </main>
  );
}
