"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Music,
  Palette,
  Save,
  Shield,
  Upload,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BGM_THEMES, type BgmTheme } from "@/lib/audio/bgm";
import {
  COMPANY_DEPARTMENTS,
  type CompanySettings,
} from "@/lib/company/settings";

export interface ManagedUser {
  id: string;
  email: string;
  display_name: string;
  department: string;
  role: "admin" | "creator";
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

interface AdminPanelClientProps {
  currentUserId: string;
  initialUsers: ManagedUser[];
  initialSettings: CompanySettings;
}

export function AdminPanelClient({
  currentUserId,
  initialUsers,
  initialSettings,
}: AdminPanelClientProps) {
  const [tab, setTab] = useState<"users" | "branding">("users");
  const [users, setUsers] = useState<ManagedUser[]>(initialUsers);
  const [settings, setSettings] = useState<CompanySettings>(initialSettings);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState<"logo" | "bgm" | null>(
    null
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pendingUsers = users.filter((u) => u.status === "pending");

  const updateUser = async (
    userId: string,
    patch: Partial<Pick<ManagedUser, "status" | "role" | "department">>
  ) => {
    setBusyUserId(userId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, ...patch }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Cập nhật thất bại.");
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? data.user : u))
      );
      setNotice("Đã cập nhật tài khoản thành công.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã có lỗi xảy ra.");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleUploadAsset = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "logo" | "bgm"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAsset(kind);
    setError(null);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || (kind === "logo" ? "png" : "mp3");
      const filePath = `${currentUserId}/brand-${kind}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("quiz-media")
        .upload(filePath, file, { upsert: true });
      if (upErr) throw upErr;

      const { data } = supabase.storage.from("quiz-media").getPublicUrl(filePath);
      if (kind === "logo") {
        setSettings((prev) => ({ ...prev, logo_url: data.publicUrl }));
      } else {
        setSettings((prev) => ({ ...prev, custom_lobby_bgm_url: data.publicUrl }));
      }
      setNotice(
        kind === "logo"
          ? "Đã tải Logo lên! Bấm Lưu cài đặt để áp dụng."
          : "Đã tải nhạc MP3 lên! Bấm Lưu cài đặt để áp dụng cho phòng chờ."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tải tệp thất bại.");
    } finally {
      setUploadingAsset(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/company/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lưu cài đặt thất bại.");
      setSettings(data.settings);
      setNotice("Đã lưu Branding & cấu hình nhạc nền công ty!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã có lỗi xảy ra.");
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Host Studio
            </Link>
            <div>
              <h1 className="flex items-center gap-2 text-lg font-black text-slate-900 sm:text-xl">
                <Shield className="h-5 w-5 text-violet-600" />
                Quản trị Nội bộ Công ty
              </h1>
              <p className="text-xs text-slate-500">
                Phê duyệt người tạo đề, phân phòng ban, tùy chỉnh Logo &amp; nhạc nền Lobby.
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6">
        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("users")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              tab === "users"
                ? "bg-violet-600 text-white shadow"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Users className="h-4 w-4" />
            Phê duyệt tài khoản
            {pendingUsers.length > 0 ? (
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-black text-slate-950">
                {pendingUsers.length} chờ duyệt
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => setTab("branding")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              tab === "branding"
                ? "bg-violet-600 text-white shadow"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Palette className="h-4 w-4" />
            Branding &amp; Nhạc nền Công ty
          </button>
        </div>

        {notice ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
            {notice}
          </div>
        ) : null}
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
            {error}
          </div>
        ) : null}

        {tab === "users" ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Nhân sự</th>
                    <th className="px-4 py-3">Phòng ban</th>
                    <th className="px-4 py-3">Vai trò</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => {
                    const isSelf = u.id === currentUserId;
                    const busy = busyUserId === u.id;
                    return (
                      <tr
                        key={u.id}
                        className={u.status === "pending" ? "bg-amber-50/50" : ""}
                      >
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-slate-900">
                            {u.display_name || "Chưa đặt tên"}
                            {isSelf ? (
                              <span className="ml-2 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-black text-violet-700">
                                BẠN
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-slate-500">{u.email}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            value={u.department}
                            disabled={busy}
                            onChange={(e) =>
                              updateUser(u.id, { department: e.target.value })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                          >
                            {COMPANY_DEPARTMENTS.map((dept) => (
                              <option key={dept} value={dept}>
                                {dept}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            value={u.role}
                            disabled={busy || isSelf}
                            onChange={(e) =>
                              updateUser(u.id, {
                                role: e.target.value as "admin" | "creator",
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 disabled:opacity-60"
                          >
                            <option value="creator">Người tạo đề</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              u.status === "approved"
                                ? "bg-emerald-100 text-emerald-800"
                                : u.status === "pending"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            {u.status === "approved"
                              ? "Đã duyệt"
                              : u.status === "pending"
                              ? "Chờ duyệt"
                              : "Từ chối / Khóa"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            {u.status !== "approved" ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  updateUser(u.id, { status: "approved" })
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Duyệt
                              </button>
                            ) : null}
                            {u.status !== "rejected" && !isSelf ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  updateUser(u.id, { status: "rejected" })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                              >
                                <X className="h-3.5 w-3.5" />
                                {u.status === "pending" ? "Từ chối" : "Khóa"}
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSaveSettings}
            className="max-w-2xl space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
          >
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-600 uppercase">
                Tên công ty / Thương hiệu hiển thị
              </label>
              <input
                type="text"
                required
                value={settings.company_name}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    company_name: e.target.value,
                  }))
                }
                placeholder="VD: ABC Corp Quiz"
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-600 uppercase">
                Logo công ty (hiển thị ở Trang chủ &amp; Lobby)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={settings.logo_url ?? ""}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      logo_url: e.target.value || null,
                    }))
                  }
                  placeholder="URL logo (https://...) hoặc tải ảnh lên"
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-violet-500"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-200">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingAsset === "logo" ? "Đang tải..." : "Tải Logo"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleUploadAsset(e, "logo")}
                    disabled={uploadingAsset !== null}
                    className="hidden"
                  />
                </label>
              </div>
              {settings.logo_url ? (
                <div className="mt-3 flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={settings.logo_url}
                    alt="Logo công ty"
                    className="h-12 max-w-[180px] rounded-xl border border-slate-200 bg-slate-50 object-contain p-1.5"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({ ...prev, logo_url: null }))
                    }
                    className="text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Gỡ logo
                  </button>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-600 uppercase">
                  Màu thương hiệu chủ đạo
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={settings.primary_color}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        primary_color: e.target.value,
                      }))
                    }
                    className="h-10 w-14 cursor-pointer rounded-lg border border-slate-200"
                  />
                  <span className="font-mono text-sm font-bold text-slate-700">
                    {settings.primary_color}
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-600 uppercase">
                  Chủ đề nhạc nền mặc định
                </label>
                <select
                  value={settings.default_bgm_theme}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      default_bgm_theme: e.target.value as BgmTheme,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold"
                >
                  {BGM_THEMES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-2xl border border-violet-100 bg-violet-50/60 p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-bold text-violet-950">
                <Music className="h-4 w-4 text-violet-600" />
                Nhạc MP3 phòng chờ riêng của công ty (tùy chọn)
              </div>
              <p className="mb-3 text-xs text-slate-600">
                Nếu để trống, phòng chờ sẽ tự phát nhạc nền synth phong cách Kahoot không bản quyền. Bạn có thể tải file MP3 (tối đa 10MB) để phát riêng cho các sự kiện YEP / Townhall.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={settings.custom_lobby_bgm_url ?? ""}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      custom_lobby_bgm_url: e.target.value || null,
                    }))
                  }
                  placeholder="URL file MP3/OGG hoặc bấm Tải MP3"
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-violet-500"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-700">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingAsset === "bgm" ? "Đang tải..." : "Tải MP3"}
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => handleUploadAsset(e, "bgm")}
                    disabled={uploadingAsset !== null}
                    className="hidden"
                  />
                </label>
              </div>
              {settings.custom_lobby_bgm_url ? (
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <audio
                    controls
                    src={settings.custom_lobby_bgm_url}
                    className="h-9 max-w-full"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        custom_lobby_bgm_url: null,
                      }))
                    }
                    className="text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Dùng lại nhạc mặc định
                  </button>
                </div>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-violet-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {savingSettings ? "Đang lưu..." : "Lưu cài đặt công ty"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
