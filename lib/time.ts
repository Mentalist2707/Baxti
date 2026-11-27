export const TZ = "Asia/Tashkent";

const OYLAR = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const HAFTA = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];
export const HAFTA_QISQA = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];

/** Toshkent vaqti bo'yicha YYYY-MM-DD */
export function todayStr(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export function weekdayIndex(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = yakshanba
}

/** Dushanbadan boshlanadigan hafta kunlari */
export function weekDays(day: string): string[] {
  const wd = weekdayIndex(day);
  const monday = addDays(day, -((wd + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function niceDate(day: string): string {
  const [, m, d] = day.split("-").map(Number);
  return `${HAFTA[weekdayIndex(day)]}, ${d}-${OYLAR[m - 1]}`;
}

export function shortDate(day: string): string {
  const t = todayStr();
  if (day === t) return "Bugun";
  if (day === addDays(t, 1)) return "Ertaga";
  if (day === addDays(t, -1)) return "Kecha";
  const [, m, d] = day.split("-").map(Number);
  return `${d}-${OYLAR[m - 1].slice(0, 3)}`;
}

export function monthName(m: number): string {
  const s = OYLAR[m - 1];
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Toshkent vaqtidagi soat (0-23) */
export function hourNow(): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false }).format(new Date()));
}

export function greeting(): string {
  const h = hourNow();
  if (h < 5) return "Xayrli tun";
  if (h < 12) return "Xayrli tong";
  if (h < 18) return "Xayrli kun";
  return "Xayrli kech";
}

/** "2026-11-28" + "10:00" (Toshkent) -> Date (UTC) */
export function tashkentToDate(day: string, time: string): Date {
  return new Date(`${day}T${time || "09:00"}:00+05:00`);
}

/** Date -> Toshkent bo'yicha "HH:MM" */
export function hm(d: Date | string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(d));
}

export function dayOf(d: Date | string): string {
  return todayStr(new Date(d));
}

export function relTime(d: Date | string): string {
  const day = dayOf(d);
  return day === todayStr() ? hm(d) : shortDate(day);
}

export function som(n: number): string {
  return Math.round(n).toLocaleString("ru-RU").replace(/,/g, " ");
}
