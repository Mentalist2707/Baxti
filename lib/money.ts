import { sql } from "./db";
import { todayStr } from "./time";

/** "35000", "35 000", "35k", "35 ming", "1.5 mln" -> so'm */
export function parseAmount(raw: string): number | null {
  const s = raw.toLowerCase().replace(/[ʻʼ‘’`']/g, "").replace(/\s+/g, " ").trim();
  const m = s.match(/^(\d+(?:[ .]\d{3})*(?:[.,]\d+)?)\s*(k|ming|mln|million|som|sum|сум)?$/);
  if (!m) return null;
  let n = Number(m[1].replace(/ (?=\d{3})/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  if (m[2] === "k" || m[2] === "ming") n *= 1000;
  if (m[2] === "mln" || m[2] === "million") n *= 1_000_000;
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

/**
 * Bot xabaridan xarajat/kirim ajratadi:
 *  "tushlik 35000", "taksi 18 ming", "35000 non", "+600000 maosh", "kirim 2 mln oylik"
 * Summa 500 so'mdan kam bo'lsa va ming/k/mln yozilmagan bo'lsa — xarajat hisoblanmaydi (masalan "kitob 30 bet").
 */
export function parseExpense(text: string): { kind: "in" | "out"; amount: number; label: string } | null {
  let t = text.trim();
  if (t.includes("\n") || t.length > 80) return null;
  let kind: "in" | "out" = "out";
  if (/^\+/.test(t)) { kind = "in"; t = t.slice(1).trim(); }
  const km = t.match(/^(kirim|maosh|oylik|daromad)\b\s*/i);
  if (km) { kind = "in"; if (/^kirim/i.test(km[1])) t = t.slice(km[0].length); }
  const amt = "(\\d+(?:[ .]\\d{3})*(?:[.,]\\d+)?\\s*(?:k|ming|mln|million|soʻm|so'm|som|sum)?)";
  let m = t.match(new RegExp(`^(.+?)\\s+${amt}$`, "i"));
  let label = m?.[1], a = m?.[2];
  if (!m) {
    m = t.match(new RegExp(`^${amt}\\s+(.+)$`, "i"));
    a = m?.[1]; label = m?.[2];
  }
  if (!a || !label || /\d{1,2}:\d{2}/.test(t)) return null;
  const amount = parseAmount(a);
  if (!amount) return null;
  if (amount < 500 && !/(k|ming|mln)/i.test(a)) return null;
  label = label.replace(/[:\-–—]+$/, "").trim();
  if (!label || label.length > 40) return null;
  return { kind, amount, label: label.charAt(0).toUpperCase() + label.slice(1) };
}

export async function addTxRow(uid: number | string, kind: "in" | "out", amount: number, label: string) {
  const [r] = await sql<{ id: string }>`INSERT INTO transactions (user_id, amount, kind, bolim, note, day) VALUES (${uid}, ${amount}, ${kind}, ${label}, ${null}, ${todayStr()}) RETURNING id::text`;
  return r.id;
}

export async function dayTotal(uid: number | string, day: string) {
  const rows = await sql<{ bolim: string | null; note: string | null; amount: string }>`SELECT bolim, note, amount FROM transactions WHERE user_id = ${uid} AND kind = 'out' AND day = ${day} ORDER BY id`;
  return { rows, total: rows.reduce((a, r) => a + Number(r.amount), 0) };
}

/** Oy bo'yicha toifalar: joriy va oldingi oy */
export async function monthCats(uid: number | string, f: string, nf: string) {
  return sql<{ bolim: string; total: string; n: number }>`SELECT COALESCE(bolim, 'Boshqa') AS bolim, SUM(amount) AS total, COUNT(*)::int AS n FROM transactions WHERE user_id = ${uid} AND kind = 'out' AND day >= ${f} AND day < ${nf} GROUP BY 1 ORDER BY 2 DESC`;
}
