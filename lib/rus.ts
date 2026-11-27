import { sql } from "./db";
import { BANK } from "./words";

export const DAILY_N = 10;

export type W = { id: string; ru: string; uz: string };

/** Foydalanuvchida umuman so'z bo'lmasa, boshlang'ich bankni zaxiraga qo'shadi */
export async function ensureBank(uid: number) {
  const [c] = await sql<{ n: number }>`SELECT COUNT(*)::int AS n FROM words WHERE user_id = ${uid}`;
  if (c.n > 0) return;
  for (let lvl = 0; lvl < BANK.length; lvl++) {
    for (const [ru, uz] of BANK[lvl]) {
      await sql`INSERT INTO words (user_id, ru, uz, level) VALUES (${uid}, ${ru}, ${uz}, ${lvl}) ON CONFLICT (user_id, ru) DO NOTHING`;
    }
  }
}

/** Hali o'rganilmagan (zaxiradagi) so'zlar soni */
export async function stockLeft(uid: number): Promise<number> {
  const [r] = await sql<{ n: number }>`SELECT COUNT(*)::int AS n FROM words WHERE user_id = ${uid} AND introduced IS NULL`;
  return r.n;
}

/** Bugungi majburiy 10 so'z. Yo'q bo'lsa yaratadi: avval zaxiradan yangi so'zlar, yetmasa eski so'zlardan takror. */
export async function getDaily(uid: number, day: string): Promise<{ passed: boolean; words: W[] } | null> {
  let [row] = await sql<{ word_ids: string[]; passed: boolean }>`SELECT word_ids, passed FROM rus_daily WHERE user_id = ${uid} AND day = ${day}`;
  if (!row) {
    await ensureBank(uid);
    const fresh = await sql<{ id: string }>`SELECT id::text FROM words WHERE user_id = ${uid} AND introduced IS NULL ORDER BY level, id LIMIT ${DAILY_N}`;
    let ids = fresh.map((r) => r.id);
    if (ids.length < DAILY_N) {
      const old = await sql<{ id: string }>`SELECT id::text FROM words WHERE user_id = ${uid} AND introduced IS NOT NULL ORDER BY next_review, box, random() LIMIT ${DAILY_N - ids.length}`;
      ids = ids.concat(old.map((r) => r.id));
    }
    if (ids.length < 4) return null;
    await sql`UPDATE words SET introduced = ${day} WHERE user_id = ${uid} AND id = ANY(${ids}::bigint[]) AND introduced IS NULL`;
    await sql`INSERT INTO rus_daily (user_id, day, word_ids) VALUES (${uid}, ${day}, ${ids}::bigint[]) ON CONFLICT DO NOTHING`;
    [row] = await sql<{ word_ids: string[]; passed: boolean }>`SELECT word_ids, passed FROM rus_daily WHERE user_id = ${uid} AND day = ${day}`;
  }
  if (row.passed) return { passed: true, words: [] };
  const words = await sql<W>`SELECT id::text, ru, uz FROM words WHERE user_id = ${uid} AND id = ANY(${row.word_ids}::bigint[]) ORDER BY id`;
  return { passed: false, words };
}

/** Variantlar uchun boshqa so'zlar */
export async function distractors(uid: number): Promise<W[]> {
  return sql<W>`SELECT id::text, ru, uz FROM words WHERE user_id = ${uid} ORDER BY introduced NULLS LAST, random() LIMIT 60`;
}

/** "привет - salom" ko'rinishidagi qatorlarni ajratadi */
export function parseWordLines(text: string): [string, string][] {
  const out: [string, string][] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.trim().replace(/^\d+[.)]\s*/, "").match(/^(.*[А-Яа-яЁё].*?)\s*[-–—=:]\s*(.+)$/);
    if (m && m[1].trim() && m[2].trim()) out.push([m[1].trim(), m[2].trim()]);
  }
  return out;
}

export async function addWords(uid: number, pairs: [string, string][]): Promise<number> {
  let n = 0;
  for (const [ru, uz] of pairs) {
    const r = await sql`INSERT INTO words (user_id, ru, uz, level) VALUES (${uid}, ${ru}, ${uz}, 100) ON CONFLICT (user_id, ru) DO NOTHING RETURNING id`;
    n += r.length;
  }
  return n;
}
