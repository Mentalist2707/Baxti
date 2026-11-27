import { NextResponse } from "next/server";
import { saveSteps, stepsToken } from "@/lib/steps";
import { todayStr } from "@/lib/time";

export const dynamic = "force-dynamic";

/** iPhone Shortcuts: GET/POST /api/steps?u=ID&t=KALIT&steps=8500[&day=YYYY-MM-DD] */
async function handle(req: Request) {
  const url = new URL(req.url);
  let body: Record<string, unknown> = {};
  if (req.method === "POST") body = await req.json().catch(() => ({}));
  const get = (k: string) => String(url.searchParams.get(k) ?? body[k] ?? "");
  const u = get("u"), t = get("t");
  if (!u || t !== stepsToken(u)) return NextResponse.json({ ok: false, error: "kalit notoʻgʻri" }, { status: 401 });
  const n = Math.round(Number(get("steps").replace(/[^\d.,]/g, "").replace(",", ".")));
  const day = /^\d{4}-\d{2}-\d{2}$/.test(get("day")) ? get("day") : todayStr();
  const ok = await saveSteps(u, n, day, "iphone");
  return NextResponse.json({ ok, steps: n, day }, { status: ok ? 200 : 400 });
}
export const GET = handle;
export const POST = handle;
