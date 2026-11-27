import { sql } from "@/lib/db";
import { parseAmount } from "@/lib/money";
import { todayStr } from "@/lib/time";

export const EHSON_HOURS = ["08:00", "14:00", "20:00"];

export async function addEhson(uid: string | number, amount = 0, note: string | null = null, day = todayStr()) {
  const [r] = await sql<{ id: string }>`INSERT INTO ehson (user_id, day, amount, note) VALUES (${uid}, ${day}, ${Math.max(0, Math.round(amount))}, ${note}) RETURNING id::text`;
  return r.id;
}
export async function ehsonDone(uid: string | number, day = todayStr()) {
  const r = await sql`SELECT 1 FROM ehson WHERE user_id = ${uid} AND day = ${day} LIMIT 1`;
  return r.length > 0;
}
export async function ehsonStats(uid: string | number, from: string, to: string) {
  const [r] = await sql<{ days: number; times: number; total: string }>`SELECT COUNT(DISTINCT day)::int AS days, COUNT(*)::int AS times, COALESCE(SUM(amount),0)::text AS total FROM ehson WHERE user_id = ${uid} AND day >= ${from} AND day < ${to}`;
  return { days: r.days, times: r.times, total: Number(r.total) };
}
/** "ehson 10000", "sadaqa 5 ming masjidga", "ehson qildim" */
export function parseEhson(text: string): { amount: number; note: string | null } | null {
  const t = text.trim();
  const m = t.match(/^(ehson|exson|sadaqa|xayriya)\b\s*(.*)$/i);
  if (!m) return null;
  let rest = m[2].replace(/^qildim\b/i, "").trim();
  let amount = 0;
  const U = "(\\d+(?:[ .]\\d{3})*(?:[.,]\\d+)?\\s*(?:k|ming|mln|so'm|soʻm|som|sum)?)";
  const lead = rest.match(new RegExp(`^${U}(?:\\s+(.*))?$`, "i"));
  const tail = rest.match(new RegExp(`^(.*?)\\s+${U}$`, "i"));
  if (lead && parseAmount(lead[1])) { amount = parseAmount(lead[1])!; rest = lead[2] ?? ""; }
  else if (tail && parseAmount(tail[2])) { amount = parseAmount(tail[2])!; rest = tail[1]; }
  rest = rest.replace(/\s*qildim$/i, "");
  return { amount, note: rest.trim() || null };
}
