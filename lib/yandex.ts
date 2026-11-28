import { sql } from "@/lib/db";
import { parseAmount } from "@/lib/money";
import { todayStr } from "@/lib/time";

export const YX_CATS = ["Yoqilgʻi", "Komissiya", "Taʼmir", "Moyka", "Jarima", "Ijara", "Boshqa"];
const CAT_WORDS: [RegExp, string][] = [
  [/^(gaz|metan|propan|benzin|yoqil\S*|zapravka|zaprafka)$/i, "Yoqilgʻi"],
  [/^(komissiya|komissya|foiz|park)$/i, "Komissiya"],
  [/^(ta\S?mir|remont|usta|zapchast\S*|moy|masla)$/i, "Taʼmir"],
  [/^(moyka|yuvish)$/i, "Moyka"],
  [/^(jarima|shtraf)$/i, "Jarima"],
  [/^(ijara|arenda)$/i, "Ijara"],
];

export type YxParsed =
  | { kind: "in"; amount: number; orders: number | null; hours: number | null; km: number | null }
  | { kind: "out"; amount: number; cat: string; note: string | null };

/** "yandex 350000", "yandex 350 ming 12 zakaz 9 soat 140 km", "yandex gaz 60000", "taksi benzin 80 ming" */
export function parseYandex(text: string): YxParsed | null {
  const m = text.trim().match(/^(yandex|yandeks|яндекс|taksi|taxi)(\s+pro)?\s+(.+)$/i);
  if (!m) return null;
  let rest = m[3].trim();
  const first = rest.split(/\s+/)[0];
  const cat = CAT_WORDS.find(([re]) => re.test(first))?.[1] ?? (/^(xarajat|chiqim|-)$/i.test(first) ? "Boshqa" : null);
  if (cat) {
    rest = rest.slice(first.length).trim();
    const am = rest.match(/^(\d+(?:[ .]\d{3})*(?:[.,]\d+)?\s*(?:k|ming|mln|so'm|soʻm|som|sum)?)(?:\s+(.*))?$/i);
    const amount = am ? parseAmount(am[1]) : null;
    if (!amount) return null;
    return { kind: "out", amount, cat, note: am?.[2]?.trim() || null };
  }
  const num = (re: RegExp) => { const x = rest.match(re); if (!x) return null; rest = rest.replace(x[0], " "); return Number(x[1].replace(",", ".")); };
  const orders = num(/(\d{1,3})\s*(?:ta\s*)?(?:zakaz|buyurtma|zakas|заказ)\S*/i);
  const hours = num(/(\d{1,2}(?:[.,]\d+)?)\s*(?:soat|s\b|час)\S*/i);
  const km = num(/(\d{1,4})\s*(?:km|kilometr)\S*/i);
  rest = rest.replace(/\s+/g, " ").trim();
  const amount = rest ? parseAmount(rest) : null;
  if (!amount || amount < 1000) return null;
  return { kind: "in", amount, orders, hours, km };
}

/** Yozuvni saqlaydi va Hamyonga ham (Yandex Pro kirim / xarajat) tushiradi */
export async function addYx(uid: number | string, e: YxParsed, day = todayStr()) {
  const [r] = await sql<{ id: string }>`INSERT INTO yx_entries (user_id, day, kind, amount, cat, orders, hours, km, note)
    VALUES (${uid}, ${day}, ${e.kind}, ${e.amount}, ${e.kind === "out" ? e.cat : null}, ${e.kind === "in" ? e.orders : null}, ${e.kind === "in" ? e.hours : null}, ${e.kind === "in" ? e.km : null}, ${e.kind === "out" ? e.note : null}) RETURNING id::text`;
  await sql`INSERT INTO transactions (user_id, amount, kind, bolim, note, day) VALUES (${uid}, ${e.amount}, ${e.kind}, ${e.kind === "in" ? "Yandex Pro" : `Taksi: ${e.cat}`}, ${"yx:" + r.id}, ${day})`;
  return r.id;
}
export async function deleteYx(uid: number | string, id: string) {
  await sql`DELETE FROM yx_entries WHERE id = ${id} AND user_id = ${uid}`;
  await sql`DELETE FROM transactions WHERE user_id = ${uid} AND note = ${"yx:" + id}`;
}

export type YxStats = { income: number; exp: number; net: number; orders: number; hours: number; km: number; days: number };
export async function yxStats(uid: number | string, from: string, to: string): Promise<YxStats> {
  const [r] = await sql<{ income: string; exp: string; orders: number; hours: string; km: number; days: number }>`SELECT
    COALESCE(SUM(amount) FILTER (WHERE kind='in'),0)::text AS income, COALESCE(SUM(amount) FILTER (WHERE kind='out'),0)::text AS exp,
    COALESCE(SUM(orders),0)::int AS orders, COALESCE(SUM(hours),0)::text AS hours, COALESCE(SUM(km),0)::int AS km,
    COUNT(DISTINCT day) FILTER (WHERE kind='in')::int AS days
    FROM yx_entries WHERE user_id = ${uid} AND day >= ${from} AND day < ${to}`;
  const income = Number(r.income), exp = Number(r.exp);
  return { income, exp, net: income - exp, orders: r.orders, hours: Number(r.hours), km: r.km, days: r.days };
}
