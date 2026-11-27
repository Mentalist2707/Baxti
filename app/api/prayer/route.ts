import { NextResponse } from "next/server";
import { prayerTimes } from "@/lib/prayer";
import { todayStr } from "@/lib/time";

/** Tekshirish uchun: /api/prayer?key=CRON_SECRET&region=Toshkent */
export async function GET(req: Request) {
  const u = new URL(req.url);
  if (u.searchParams.get("key") !== process.env.CRON_SECRET) return NextResponse.json({ ok: false }, { status: 401 });
  const region = u.searchParams.get("region") || "Toshkent";
  return NextResponse.json({ region, day: todayStr(), times: await prayerTimes(region, todayStr()) });
}
