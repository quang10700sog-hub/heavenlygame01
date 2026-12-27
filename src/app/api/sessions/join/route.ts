import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { joinSessionSchema } from "@/lib/game/schemas";

export async function POST(request: Request) {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Máy chủ chưa cấu hình Supabase Service Key." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = joinSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Thông tin tham gia không hợp lệ." },
      { status: 400 }
    );
  }

  const { pin, nickname, avatar } = parsed.data;

  const { data: session, error: sessErr } = await admin
    .from("game_sessions")
    .select("id, pin, mode, status")
    .eq("pin", pin)
    .single();

  if (sessErr || !session) {
    return NextResponse.json(
      { error: "Không tìm thấy phòng với mã PIN này." },
      { status: 404 }
    );
  }

  if (session.status === "finished") {
    return NextResponse.json(
      { error: "Phiên chơi này đã kết thúc." },
      { status: 400 }
    );
  }

  const cookieStore = await cookies();
  const cookieName = `splay_player_${pin}`;
  const existingToken = cookieStore.get(cookieName)?.value;

  // Reconnect if this browser already joined this PIN
  if (existingToken) {
    const { data: existingPlayer } = await admin
      .from("session_players")
      .select("id, nickname, avatar, score, streak")
      .eq("session_id", session.id)
      .eq("player_token", existingToken)
      .single();

    if (existingPlayer) {
      return NextResponse.json({
        player: existingPlayer,
        mode: session.mode,
        pin: session.pin,
        reconnected: true,
      });
    }
  }

  if (session.mode === "live" && session.status !== "lobby") {
    return NextResponse.json(
      { error: "Phòng chơi trực tiếp đã bắt đầu, không thể vào muộn." },
      { status: 400 }
    );
  }

  const playerToken = randomBytes(24).toString("hex");
  const { data: player, error: playerErr } = await admin
    .from("session_players")
    .insert({
      session_id: session.id,
      nickname,
      avatar,
      player_token: playerToken,
    })
    .select("id, nickname, avatar, score, streak")
    .single();

  if (playerErr || !player) {
    return NextResponse.json(
      { error: playerErr?.message || "Không thể tham gia phòng." },
      { status: 500 }
    );
  }

  const response = NextResponse.json(
    {
      player,
      mode: session.mode,
      pin: session.pin,
      reconnected: false,
    },
    { status: 201 }
  );

  response.cookies.set(cookieName, playerToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });

  return response;
}
