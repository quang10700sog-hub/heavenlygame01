import Link from "next/link";
import { Database, Play, Terminal } from "lucide-react";

export function SupabaseSetupBanner({
  title = "Chưa kết nối Supabase",
}: {
  title?: string;
}) {
  return (
    <div className="mx-auto max-w-2xl rounded-3xl border border-amber-200 bg-white p-8 shadow-xl">
      <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
        <Database className="h-6 w-6" />
      </div>
      <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">
        Tính năng đăng nhập Host, lưu bộ câu hỏi và mở phòng Live Realtime cần kết nối với
        dự án Supabase của bạn. Khi nào bạn setup Supabase xong, chỉ cần làm 3 bước ngắn sau:
      </p>

      <ol className="mt-5 space-y-3 rounded-2xl bg-slate-50 p-5 text-sm text-slate-700">
        <li className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-600 text-xs font-bold text-white">
            1
          </span>
          <span>
            Mở <strong>Supabase SQL Editor</strong> và chạy file{" "}
            <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs font-semibold">
              supabase/migrations/0001_initial_schema.sql
            </code>
            .
          </span>
        </li>
        <li className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-600 text-xs font-bold text-white">
            2
          </span>
          <span>
            Sao chép <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">.env.example</code>{" "}
            thành <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">.env.local</code> và
            điền 3 key API của dự án Supabase.
          </span>
        </li>
        <li className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-600 text-xs font-bold text-white">
            3
          </span>
          <span className="flex items-center gap-1.5">
            Khởi động lại server <Terminal className="inline h-4 w-4 text-slate-500" />{" "}
            <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">npm run dev</code>.
          </span>
        </li>
      </ol>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link
          href="/demo"
          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white shadow-md transition hover:bg-violet-700"
        >
          <Play className="h-4 w-4" />
          Chơi thử ngay bản Demo (không cần Supabase)
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Về trang chủ
        </Link>
      </div>
    </div>
  );
}
