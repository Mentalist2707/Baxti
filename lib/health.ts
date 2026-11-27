import { sql } from "./db";
import { todayStr } from "./time";

export async function saveWeight(uid: number | string, kg: number, day = todayStr()) {
  if (!(kg > 20 && kg < 400)) return false;
  await sql`INSERT INTO weights (user_id, day, kg) VALUES (${uid}, ${day}, ${kg}) ON CONFLICT (user_id, day) DO UPDATE SET kg = EXCLUDED.kg`;
  return true;
}
export async function saveSleep(uid: number | string, hours: number, day = todayStr()) {
  if (!(hours >= 0 && hours <= 24)) return false;
  await sql`INSERT INTO sleeps (user_id, day, hours) VALUES (${uid}, ${day}, ${hours}) ON CONFLICT (user_id, day) DO UPDATE SET hours = EXCLUDED.hours`;
  return true;
}
export async function saveHeight(uid: number | string, cm: number) {
  if (!(cm > 80 && cm < 260)) return false;
  await sql`UPDATE users SET height_cm = ${cm} WHERE id = ${uid}`;
  return true;
}

const num = (s: string) => Number(s.replace(",", "."));

/** Botga yozilgan matndan sog'liq ma'lumotini ajratadi: "vazn 72.5", "bo'y 178", "uyqu 7", "7 soat uxladim" */
export function parseHealth(text: string): { kind: "weight" | "height" | "sleep"; value: number } | null {
  const t = text.toLowerCase().replace(/[ʻʼ‘’`']/g, "").trim();
  let m = t.match(/^(vazn|ogirlik|vazin|kg)\s*[:=-]?\s*(\d{2,3}(?:[.,]\d)?)\s*(kg)?$/) || t.match(/^(\d{2,3}(?:[.,]\d)?)\s*kg$/);
  if (m) return { kind: "weight", value: num(m[2] ?? m[1]) };
  m = t.match(/^(boy|boyim|boy uzunligi)\s*[:=-]?\s*(\d{2,3}(?:[.,]\d)?)\s*(sm|cm)?$/) || t.match(/^(\d{3})\s*(sm|cm)$/);
  if (m) return { kind: "height", value: num(m[2] && /\d/.test(m[2]) ? m[2] : m[1]) };
  m = t.match(/^(uyqu|uxladim)\s*[:=-]?\s*(\d{1,2}(?:[.,]\d)?)\s*(soat)?$/) || t.match(/^(\d{1,2}(?:[.,]\d)?)\s*soat\s*(uxladim|uyqu)?$/);
  if (m) return { kind: "sleep", value: num(/\d/.test(m[2] ?? "") ? m[2] : m[1]) };
  return null;
}

export function bmi(kg?: number | null, cm?: number | null): number | null {
  if (!kg || !cm) return null;
  return Math.round((kg / (cm / 100) ** 2) * 10) / 10;
}
export function bmiLabel(b: number): string {
  if (b < 18.5) return "vazn kam";
  if (b < 25) return "meʼyorda";
  if (b < 30) return "ortiqcha vazn";
  return "semizlik";
}

/** Oy bo'yicha xulosa: o'rtacha uyqu, 6 soatdan kam tunlar, vazn boshi/oxiri */
export async function monthStats(uid: number | string, first: string, nextFirst: string) {
  const [s] = await sql<{ avg: string | null; nights: number; short: number }>`SELECT ROUND(AVG(hours),1) AS avg, COUNT(*)::int AS nights, COUNT(*) FILTER (WHERE hours < 6)::int AS short FROM sleeps WHERE user_id = ${uid} AND day >= ${first} AND day < ${nextFirst}`;
  const w = await sql<{ kg: string }>`SELECT kg FROM weights WHERE user_id = ${uid} AND day >= ${first} AND day < ${nextFirst} ORDER BY day`;
  return {
    sleepAvg: s.avg ? Number(s.avg) : null,
    nights: s.nights,
    short: s.short,
    wFirst: w.length ? Number(w[0].kg) : null,
    wLast: w.length ? Number(w[w.length - 1].kg) : null,
  };
}

export function monthBounds(day: string, back = 0): [string, string] {
  let [y, m] = day.split("-").map(Number);
  m -= back;
  while (m < 1) { m += 12; y--; }
  const f = `${y}-${String(m).padStart(2, "0")}-01`;
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  return [f, `${ny}-${String(nm).padStart(2, "0")}-01`];
}
