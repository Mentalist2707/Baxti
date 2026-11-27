import { sql } from "@/lib/db";
import { todayStr } from "@/lib/time";

export type ImpDate = { id: string; title: string; day: string; yearly: boolean; emoji: string; remind: boolean; kind: "date" | "exam"; next: string; left: number; years: number | null };

const diff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** Har yillik sana uchun keyingi kelish kuni (29-fevral → 28-fevral) */
export function nextOccurrence(day: string, yearly: boolean, today = todayStr()) {
  if (!yearly) return day;
  const y = Number(today.slice(0, 4));
  const md = day.slice(5);
  const mk = (yy: number) => {
    const leap = (yy % 4 === 0 && yy % 100 !== 0) || yy % 400 === 0;
    return `${yy}-${md === "02-29" && !leap ? "02-28" : md}`;
  };
  const cand = mk(y);
  return cand >= today ? cand : mk(y + 1);
}

export async function listDates(uid: string | number, today = todayStr()): Promise<ImpDate[]> {
  const [rows, exams] = await Promise.all([
    sql<{ id: string; title: string; day: string; yearly: boolean; emoji: string; remind: boolean }>`SELECT id::text, title, to_char(day,'YYYY-MM-DD') AS day, yearly, emoji, remind FROM important_dates WHERE user_id = ${uid}`,
    sql<{ id: string; name: string; day: string }>`SELECT id::text, name, to_char(exam_date,'YYYY-MM-DD') AS day FROM exam_subjects WHERE user_id = ${uid} AND exam_date IS NOT NULL AND exam_date >= ${today}`,
  ]);
  const out: ImpDate[] = rows.map((r) => {
    const next = nextOccurrence(r.day, r.yearly, today);
    return { ...r, kind: "date" as const, next, left: diff(today, next), years: r.yearly ? Number(next.slice(0, 4)) - Number(r.day.slice(0, 4)) : null };
  });
  for (const e of exams) out.push({ id: "e" + e.id, title: `${e.name} imtihoni`, day: e.day, yearly: false, emoji: "🎓", remind: true, kind: "exam", next: e.day, left: diff(today, e.day), years: null });
  return out.sort((a, b) => (a.left < 0 ? 1 : 0) - (b.left < 0 ? 1 : 0) || Math.abs(a.left) - Math.abs(b.left));
}

export const leftText = (n: number) => (n === 0 ? "Bugun!" : n === 1 ? "Ertaga" : n > 0 ? `${n} kun qoldi` : `${-n} kun oldin oʻtdi`);
