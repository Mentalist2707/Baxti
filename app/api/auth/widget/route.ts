import { NextResponse } from "next/server";
import { makeSessionCookie, upsertUser, verifyWidget } from "@/lib/auth";

/** Telegram Login Widget shu manzilga qaytaradi (brauzerda kirish) */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const data = Object.fromEntries(url.searchParams.entries());
  const user = verifyWidget(data);
  if (!user) return NextResponse.redirect(new URL("/?xato=kirish", url));
  await upsertUser(user);
  const res = NextResponse.redirect(new URL("/", url));
  res.cookies.set(await makeSessionCookie(user.id));
  return res;
}
