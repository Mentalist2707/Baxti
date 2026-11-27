import { sql } from "./db";

/** Boshlang'ich zikrlar ro'yxati: [arabcha, o'qilishi, ma'nosi, kunlik maqsad] */
export const DEFAULT_ZIKR: [string, string, string, number][] = [
  ["سُبْحَانَ اللّٰهِ", "Subhanalloh", "Alloh barcha nuqsondan pokdir", 33],
  ["اَلْحَمْدُ لِلّٰهِ", "Alhamdulillah", "Hamd Allohgadir", 33],
  ["اَللّٰهُ أَكْبَرُ", "Allohu akbar", "Alloh eng buyukdir", 34],
  ["أَسْتَغْفِرُ اللّٰهَ", "Astagʻfirulloh", "Allohdan magʻfirat soʻrayman", 100],
  ["لَا إِلٰهَ إِلَّا اللّٰهُ", "La ilaha illalloh", "Allohdan oʻzga iloh yoʻq", 100],
  ["سُبْحَانَ اللّٰهِ وَبِحَمْدِهِ", "Subhanallohi va bihamdihi", "Allohni hamd bilan poklayman", 100],
  ["اَللّٰهُمَّ صَلِّ عَلَى مُحَمَّدٍ", "Allohumma solli ala Muhammad", "Allohim, Muhammadga salovot ayt", 10],
  ["لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ", "La havla va la quvvata illa billah", "Kuch va quvvat faqat Allohdandir", 10],
];

export async function ensureZikr(uid: number) {
  const [c] = await sql<{ n: number }>`SELECT COUNT(*)::int AS n FROM zikrs WHERE user_id = ${uid}`;
  if (c.n > 0) return;
  for (let i = 0; i < DEFAULT_ZIKR.length; i++) {
    const [ar, tr, uz, target] = DEFAULT_ZIKR[i];
    await sql`INSERT INTO zikrs (user_id, ar, tr, uz, target, position) VALUES (${uid}, ${ar}, ${tr}, ${uz}, ${target}, ${i})`;
  }
}

export type Zikr = { id: string; ar: string | null; tr: string; uz: string | null; target: number; count: number };

export async function zikrToday(uid: number, day: string): Promise<Zikr[]> {
  return sql<Zikr>`SELECT z.id::text, z.ar, z.tr, z.uz, z.target, COALESCE(l.count, 0) AS count
    FROM zikrs z LEFT JOIN zikr_logs l ON l.zikr_id = z.id AND l.day = ${day}
    WHERE z.user_id = ${uid} ORDER BY z.position, z.id`;
}

export type ZikrSettings = { zikr_hourly: number; zikr_from: string; zikr_to: string };

export async function zikrSettings(uid: number): Promise<ZikrSettings> {
  const [u] = await sql<ZikrSettings>`SELECT zikr_hourly, zikr_from, zikr_to FROM users WHERE id = ${uid}`;
  return u ?? { zikr_hourly: 33, zikr_from: "07:00", zikr_to: "22:00" };
}

/** Joriy soatda jami necha marta zikr aytilgan */
export async function hourTotal(uid: number): Promise<number> {
  const [r] = await sql<{ n: number }>`SELECT COALESCE(SUM(h.count),0)::int AS n FROM zikr_hour h JOIN zikrs z ON z.id = h.zikr_id WHERE z.user_id = ${uid} AND h.hour = date_trunc('hour', now())`;
  return r.n;
}

/** "HH:MM" vaqt [from, to) oralig'idami */
export function inWindow(now: string, from: string, to: string): boolean {
  return from <= to ? now >= from && now < to : now >= from || now < to;
}
