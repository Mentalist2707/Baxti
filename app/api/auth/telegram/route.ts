import { NextResponse } from "next/server";
import { makeSessionCookie, upsertUser, verifyInitData } from "@/lib/auth";

export async function POST(req: Request) {
  const { initData } = await req.json().catch(() => ({}));
  const user = typeof initData === "string" ? verifyInitData(initData) : null;
  console.log("auth/telegram", user ? "ok " + user.id : "fail", req.headers.get("user-agent"));
  if (!user) return NextResponse.json({ error: "Telegram maʼlumoti tasdiqlanmadi" }, { status: 401 });
  await upsertUser(user);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(await makeSessionCookie(user.id));
  return res;
}
