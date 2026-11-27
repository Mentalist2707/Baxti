import { sql } from "./db";

/** Foydalanuvchi o'zi yaratgan barcha bo'limlar (ko'p ishlatilganlari oldinda) */
export async function bolimlar(uid: number): Promise<string[]> {
  const rows = await sql<{ bolim: string }>`
    SELECT bolim FROM (
      SELECT bolim FROM tasks WHERE user_id = ${uid} AND bolim IS NOT NULL
      UNION ALL SELECT bolim FROM notes WHERE user_id = ${uid} AND bolim IS NOT NULL
      UNION ALL SELECT bolim FROM reminders WHERE user_id = ${uid} AND bolim IS NOT NULL
      UNION ALL SELECT bolim FROM transactions WHERE user_id = ${uid} AND bolim IS NOT NULL
    ) x GROUP BY bolim ORDER BY COUNT(*) DESC, bolim LIMIT 40`;
  return rows.map((r) => r.bolim);
}

/** Odatning bugungi kungacha davom etgan seriyasi (bugun bajarilmagan bo'lsa kechadan hisoblanadi) */
export function streak(days: Set<string>, today: string, addDays: (d: string, n: number) => string): number {
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}
