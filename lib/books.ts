import { sql } from "@/lib/db";
import { addDays, todayStr } from "@/lib/time";

export type Book = { id: string; title: string; author: string | null; total_pages: number | null; current_page: number; status: string; started: string; finished: string | null; last14: number; active_days: number };

/** Kitob holati: o'qish tezligi (kuniga bet) va taxminiy tugash sanasi */
export function forecast(b: Book, today = todayStr()) {
  const pct = b.total_pages ? Math.min(100, Math.round((b.current_page / b.total_pages) * 100)) : null;
  const span = Math.max(1, Math.min(14, Math.round((Date.parse(today) - Date.parse(b.started)) / 864e5) + 1));
  const pace = b.last14 > 0 ? b.last14 / span : 0;
  const left = b.total_pages ? Math.max(0, b.total_pages - b.current_page) : null;
  const days = left != null && pace > 0 ? Math.ceil(left / pace) : null;
  return { pct, pace: Math.round(pace * 10) / 10, left, days, eta: days != null ? addDays(today, days) : null };
}

export async function listBooks(uid: string | number) {
  const from = addDays(todayStr(), -13);
  return sql<Book>`SELECT b.id::text, b.title, b.author, b.total_pages, b.current_page, b.status, to_char(b.started,'YYYY-MM-DD') AS started, to_char(b.finished,'YYYY-MM-DD') AS finished,
      COALESCE((SELECT SUM(pages) FROM book_logs l WHERE l.book_id = b.id AND l.day >= ${from}), 0)::int AS last14,
      COALESCE((SELECT COUNT(*) FROM book_logs l WHERE l.book_id = b.id AND l.pages > 0), 0)::int AS active_days
    FROM books b WHERE b.user_id = ${uid} ORDER BY (b.status = 'reading') DESC, (b.status = 'plan') DESC, COALESCE(b.finished, b.started) DESC, b.id DESC`;
}

/** Joriy betni yangilaydi va bugungi o'qilgan betlarni yozadi */
export async function setPage(uid: string | number, bookId: string | number, page: number) {
  const [b] = await sql<{ current_page: number; total_pages: number | null }>`SELECT current_page, total_pages FROM books WHERE id = ${bookId} AND user_id = ${uid}`;
  if (!b) return null;
  const p = Math.max(0, b.total_pages ? Math.min(page, b.total_pages) : page);
  const delta = p - b.current_page;
  const fin = b.total_pages != null && p >= b.total_pages;
  await sql`UPDATE books SET current_page = ${p}, status = CASE WHEN ${fin} THEN 'done' WHEN status = 'plan' THEN 'reading' ELSE status END,
    finished = CASE WHEN ${fin} THEN COALESCE(finished, ${todayStr()}::date) ELSE NULL END WHERE id = ${bookId} AND user_id = ${uid}`;
  if (delta !== 0)
    await sql`INSERT INTO book_logs (user_id, book_id, day, pages) VALUES (${uid}, ${bookId}, ${todayStr()}, ${delta})
      ON CONFLICT (book_id, day) DO UPDATE SET pages = GREATEST(0, book_logs.pages + EXCLUDED.pages)`;
  return { page: p, delta, fin };
}

/** "kitob 30", "30 bet o'qidim", "kitob 120-bet" (absolyut) */
export function parseReading(text: string): { pages: number; abs: boolean } | null {
  const t = text.toLowerCase().replace(/[ʻʼ'`’]/g, "'").trim();
  let m = t.match(/^kitob\s+(\d{1,4})\s*(?:-\s*bet(?:da)?|betda)$/) || t.match(/^(\d{1,4})\s*-\s*betda$/);
  if (m) return { pages: Number(m[1]), abs: true };
  m = t.match(/^kitob\s+\+?(\d{1,4})(\s*bet)?$/) || t.match(/^(\d{1,4})\s*(bet|sahifa)\s*(kitob\s*)?o'qidim$/);
  if (m) return { pages: Number(m[1]), abs: false };
  return null;
}
