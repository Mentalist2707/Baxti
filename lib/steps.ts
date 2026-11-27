import { createHmac } from "node:crypto";
import { sql } from "@/lib/db";
import { todayStr } from "@/lib/time";

export async function saveSteps(uid: number | string, n: number, day = todayStr(), source = "bot") {
  if (!Number.isFinite(n) || n < 0 || n > 150000) return false;
  await sql`INSERT INTO steps (user_id, day, steps, source) VALUES (${uid}, ${day}, ${Math.round(n)}, ${source})
    ON CONFLICT (user_id, day) DO UPDATE SET steps = EXCLUDED.steps, source = EXCLUDED.source, updated_at = now()`;
  return true;
}

/** "qadam 8500", "8500 qadam", "qadam 8,5 ming", "8 ming qadam yurdim" */
export function parseSteps(text: string): number | null {
  const t = text.toLowerCase().replace(/[ʻʼ'`’]/g, "").trim();
  const m = t.match(/^qadam\s*:?\s*([\d\s.,]+)\s*(k|ming)?$/) || t.match(/^([\d\s.,]+)\s*(k|ming)?\s*qadam(\s+yurdim)?$/);
  if (!m) return null;
  const raw = m[1].trim();
  let n = m[2] ? Number(raw.replace(/\s/g, "").replace(",", ".")) * 1000 : Number(raw.replace(/[\s.,]/g, ""));
  if (!Number.isFinite(n) || n <= 0 || n > 150000) return null;
  return Math.round(n);
}

/** iPhone Shortcuts uchun shaxsiy kalit */
export function stepsToken(uid: number | string) {
  return createHmac("sha256", process.env.CRON_SECRET || "x").update("steps:" + uid).digest("hex").slice(0, 20);
}

export async function stepsRange(uid: number | string, from: string, to: string) {
  const [r] = await sql<{ avg: string | null; total: string; days: number; hit: number; best: number | null }>`SELECT ROUND(AVG(steps))::text AS avg, COALESCE(SUM(steps),0)::text AS total, COUNT(*)::int AS days,
    COUNT(*) FILTER (WHERE steps >= (SELECT steps_goal FROM users WHERE id = ${uid}))::int AS hit, MAX(steps) AS best
    FROM steps WHERE user_id = ${uid} AND day >= ${from} AND day < ${to}`;
  return { avg: r.avg ? Number(r.avg) : null, total: Number(r.total), days: r.days, hit: r.hit, best: r.best };
}
