import { sql } from "./db";

export const REGIONS = ["Toshkent", "Andijon", "Namangan", "Fargʻona", "Qoʻqon", "Samarqand", "Buxoro", "Navoiy", "Qarshi", "Termiz", "Jizzax", "Guliston", "Nukus", "Urganch", "Xiva", "Denov", "Margʻilon", "Angren", "Zarafshon"];
// islomapi.uz nomlari (apostrof belgisiz)
const API_NAME: Record<string, string> = { "Fargʻona": "Farg'ona", "Qoʻqon": "Qo'qon", "Margʻilon": "Marg'ilon" };
// Zaxira (aladhan.com) uchun koordinatalar
const COORD: Record<string, [number, number]> = {
  Toshkent: [41.31, 69.28], Andijon: [40.78, 72.34], Namangan: [41.0, 71.67], "Fargʻona": [40.38, 71.79], "Qoʻqon": [40.53, 70.94], Samarqand: [39.65, 66.96],
  Buxoro: [39.77, 64.42], Navoiy: [40.1, 65.38], Qarshi: [38.86, 65.79], Termiz: [37.22, 67.28], Jizzax: [40.12, 67.84], Guliston: [40.49, 68.78],
  Nukus: [42.46, 59.6], Urganch: [41.55, 60.63], Xiva: [41.38, 60.36], Denov: [38.27, 67.9], "Margʻilon": [40.47, 71.72], Angren: [41.02, 70.14], Zarafshon: [41.57, 64.2],
};

export type Times = { bomdod: string; quyosh: string; peshin: string; asr: string; shom: string; xufton: string };
export const NAMES: [keyof Times, string][] = [["bomdod", "Bomdod"], ["peshin", "Peshin"], ["asr", "Asr"], ["shom", "Shom"], ["xufton", "Xufton"]];

const hhmm = (s: string) => (s || "").slice(0, 5);

/** Namoz vaqtlari (kunlik kesh bilan). Avval islomapi.uz (rasmiy), bo'lmasa aladhan.com (Hanafiy asr) */
export async function prayerTimes(region: string, day: string): Promise<Times | null> {
  const key = `prayer:${region}:${day}`;
  const [c] = await sql<{ value: string }>`SELECT value FROM app_state WHERE key = ${key}`;
  if (c) return JSON.parse(c.value);
  let t: Times | null = null;
  try {
    const r = await fetch(`https://islomapi.uz/api/present/day?region=${encodeURIComponent(API_NAME[region] ?? region)}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    const j = await r.json();
    const x = j?.times;
    if (x?.peshin) t = { bomdod: hhmm(x.tong_saharlik), quyosh: hhmm(x.quyosh), peshin: hhmm(x.peshin), asr: hhmm(x.asr), shom: hhmm(x.shom_iftor), xufton: hhmm(x.hufton) };
  } catch {}
  if (!t) {
    try {
      const [lat, lon] = COORD[region] ?? COORD.Toshkent;
      const [y, m, d] = day.split("-");
      const r = await fetch(`https://api.aladhan.com/v1/timings/${d}-${m}-${y}?latitude=${lat}&longitude=${lon}&method=3&school=1&timezonestring=Asia/Tashkent`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
      const x = (await r.json())?.data?.timings;
      if (x?.Dhuhr) t = { bomdod: hhmm(x.Fajr), quyosh: hhmm(x.Sunrise), peshin: hhmm(x.Dhuhr), asr: hhmm(x.Asr), shom: hhmm(x.Maghrib), xufton: hhmm(x.Isha) };
    } catch {}
  }
  if (t) await sql`INSERT INTO app_state (key, value) VALUES (${key}, ${JSON.stringify(t)}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  return t;
}

export function nextPrayer(t: Times, now: string): { name: string; time: string } | null {
  for (const [k, n] of NAMES) if (t[k] > now) return { name: n, time: t[k] };
  return null;
}
