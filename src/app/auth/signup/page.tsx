"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Lock, Mail, Sparkles, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { SupabaseSetupBanner } from "@/components/ui/SupabaseSetupBanner";
import { COMPANY_DEPARTMENTS } from "@/lib/company/settings";

export default function SignupPage() {
  const router = useRouter();
  const isConfigured = getSupabasePublicEnv().isConfigured;

  const [displayName, setDisplayName] = useState("");
  const [department, setDepartment] = useState<string>(COMPANY_DEPARTMENTS[0]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!isConfigured) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 px-4 py-12">
        <SupabaseSetupBanner title="Đăng ký tài khoản nội bộ cần kết nối Supabase" />
      </main>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: authErr } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            display_name: displayName.trim(),
            department,
          },
        },
      });
      if (authErr) throw authErr;

      if (data.session) {
        router.push("/dashboard");
        router.refresh();
      } else {
        setInfo(
          "Đăng ký thành công! Vui lòng kiểm tra email xác nhận (nếu bật xác thực email) và chờ Admin công ty phê duyệt quyền tạo đề."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Đăng ký không thành công."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-white/15 bg-white p-8 shadow-2xl">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-lg font-black text-violet-700"
        >
          <Sparkles className="h-5 w-5" />
          S_Play Nội Bộ
        </Link>

        <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
          Đăng ký tài khoản tạo đề
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Tài khoản đầu tiên đăng ký tự động trở thành <strong>Admin</strong>. Các tài khoản nhân sự tiếp theo sẽ chờ Admin duyệt trước khi sử dụng.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-600 uppercase">
              Họ tên hiển thị
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="VD: Nguyễn Minh Anh"
                className="w-full rounded-xl border border-slate-200 py-3 pr-4 pl-10 text-sm font-medium outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-200"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-600 uppercase">
              Phòng ban
            </label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-10 text-sm font-semibold outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-200"
              >
                {COMPANY_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-600 uppercase">
              Email công ty
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ten@congty.com"
                className="w-full rounded-xl border border-slate-200 py-3 pr-4 pl-10 text-sm font-medium outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-200"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-600 uppercase">
              Mật khẩu (tối thiểu 6 ký tự)
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 py-3 pr-4 pl-10 text-sm font-medium outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-200"
              />
            </div>
          </div>

          {error ? (
            <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </div>
          ) : null}

          {info ? (
            <div className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
              {info}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-violet-700 disabled:opacity-60"
          >
            {loading ? "Đang gửi đăng ký..." : "Gửi yêu cầu đăng ký"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Đã có tài khoản?{" "}
          <Link
            href="/auth/login"
            className="font-bold text-violet-700 hover:underline"
          >
            Đăng nhập
          </Link>
        </p>
      </div>
    </main>
  );
}
