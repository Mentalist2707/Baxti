import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { appUrl, esc, openAppButton, tg } from "@/lib/telegram";
import { DAILY_N } from "@/lib/rus";
import { monthBounds, monthStats } from "@/lib/health";
import { NAMES, prayerTimes } from "@/lib/prayer";
import { dayTotal, monthCats } from "@/lib/money";
import { listDates } from "@/lib/dates";
import { quoteOfDay } from "@/lib/quotes";
import { yxStats } from "@/lib/yandex";
import { EHSON_HOURS, ehsonDone, ehsonStats } from "@/lib/ehson";
import { addDays, hm, hourNow, som, todayStr, weekdayIndex } from "@/lib/time";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: Request) {
  const key = process.env.CRON_SECRET;
  const url = new URL(req.url);
  return !!key && (url.searchParams.get("key") === key || req.headers.get("authorization") === `Bearer ${key}`);
}

const REP: Record<string, string> = { none: "", daily: "Har kuni", weekly: "Har hafta" };
const MOODS = ["Ogʻir", "Yomon", "Oʻrtacha", "Yaxshi", "Zoʻr"];

export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ ok: false }, { status: 401 });
  const sent = await sendDueReminders();
  const weekly = await maybeWeekly();
  const zikr = await zikrNotices().catch((e) => { console.error("zikr", e); return 0; });
  const health = await healthNotices().catch((e) => { console.error("health", e); return 0; });
  const pul = await moneyNotices().catch((e) => { console.error("pul", e); return 0; });
  const namoz = await prayerNotices().catch((e) => { console.error("namoz", e); return 0; });
  const rus = await rusNotices().catch((e) => { console.error("rus", e); return 0; });
  const yandex = await yandexNotices().catch((e) => { console.error("yandex", e); return 0; });
  const iqtibos = await quoteNotices().catch((e) => { console.error("iqtibos", e); return 0; });
  const sana = await dateNotices().catch((e) => { console.error("sana", e); return 0; });
  const ehson = await ehsonNotices().catch((e) => { console.error("ehson", e); return 0; });
  await sql`INSERT INTO app_state (key, value) VALUES ('last_tick', ${new Date().toISOString() + " sent=" + sent})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  return NextResponse.json({ ok: true, sent, weekly, rus, zikr, health, namoz, pul, ehson, sana, iqtibos, yandex });
}
export const POST = GET;

async function sendDueReminders() {
  // Vaqti kelganlarni atomik tarzda "olamiz": takrorlanadiganlarini keyingi vaqtga suramiz, qolganlarini o'chiramiz
  const due = await sql<{ id: number; user_id: number; text: string; bolim: string | null; repeat: string; sent_for: string }>`
    WITH d AS (SELECT id, remind_at AS sent_for FROM reminders WHERE active AND remind_at <= now() ORDER BY remind_at LIMIT 200 FOR UPDATE SKIP LOCKED)
    UPDATE reminders r SET
      last_sent_at = now(),
      active = (r.repeat <> 'none'),
      remind_at = CASE r.repeat
        WHEN 'daily' THEN r.remind_at + interval '1 day' * GREATEST(1, CEIL(EXTRACT(EPOCH FROM (now() - r.remind_at)) / 86400.0 + 0.000001))
        WHEN 'weekly' THEN r.remind_at + interval '7 days' * GREATEST(1, CEIL(EXTRACT(EPOCH FROM (now() - r.remind_at)) / 604800.0 + 0.000001))
        ELSE r.remind_at END
    FROM d WHERE r.id = d.id
    RETURNING r.id, r.user_id, r.text, r.bolim, r.repeat, d.sent_for`;
  let n = 0;
  for (const r of due) {
    const meta = [REP[r.repeat], r.bolim ? "#" + r.bolim : ""].filter(Boolean).join(" · ");
    try {
      await tg("sendMessage", {
        chat_id: r.user_id,
        parse_mode: "HTML",
        text: `⏰ <b>Eslatma · ${hm(r.sent_for)}</b>\n${esc(r.text)}${meta ? `\n<i>${esc(meta)}</i>` : ""}`,
        reply_markup: { inline_keyboard: [[{ text: "✅ Bajarildi", callback_data: `rdone:${r.id}` }, { text: "⏰ 10 daqiqaga", callback_data: `rsnooze:${r.id}` }], [openAppButton()]] },
      });
      n++;
    } catch (e) {
      console.error("reminder", r.id, e);
    }
  }
  return n;
}

/** Yakshanba 20:00 dan keyin, haftasiga bir marta xulosa yuboradi */
async function maybeWeekly() {
  const t = todayStr();
  if (weekdayIndex(t) !== 0 || hourNow() < 20) return 0;
  const claimed = await sql`INSERT INTO app_state (key, value) VALUES (${"weekly:" + t}, 'sent') ON CONFLICT DO NOTHING RETURNING key`;
  if (!claimed.length) return 0;
  const from = addDays(t, -6);
  const users = await sql<{ id: number }>`SELECT id FROM users WHERE weekly_summary`;
  let n = 0;
  for (const u of users) {
    try {
      const text = await weeklyText(u.id, from, t);
      if (!text) continue;
      await tg("sendMessage", { chat_id: u.id, parse_mode: "HTML", text, reply_markup: { inline_keyboard: [[openAppButton()]] } });
      n++;
    } catch (e) {
      console.error("weekly", u.id, e);
    }
  }
  return n;
}

async function weeklyText(uid: number, from: string, to: string): Promise<string | null> {
  const [tk, hb, logs, moods, spend, goals] = await Promise.all([
    sql<{ total: number; done: number }>`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE done)::int AS done FROM tasks WHERE user_id = ${uid} AND due_date BETWEEN ${from} AND ${to}`,
    sql<{ id: number; name: string }>`SELECT id, name FROM habits WHERE user_id = ${uid} AND NOT archived`,
    sql<{ habit_id: number; n: number }>`SELECT habit_id, COUNT(*)::int AS n FROM habit_logs WHERE habit_id IN (SELECT id FROM habits WHERE user_id = ${uid}) AND day BETWEEN ${from} AND ${to} GROUP BY habit_id`,
    sql<{ mood: number; n: number }>`SELECT mood, COUNT(*)::int AS n FROM journal WHERE user_id = ${uid} AND mood IS NOT NULL AND day BETWEEN ${from} AND ${to} GROUP BY mood ORDER BY n DESC, mood DESC LIMIT 1`,
    sql<{ total: string; top: string | null }>`SELECT COALESCE(SUM(amount),0) AS total, (SELECT bolim FROM transactions WHERE user_id = ${uid} AND kind='out' AND day BETWEEN ${from} AND ${to} AND bolim IS NOT NULL GROUP BY bolim ORDER BY SUM(amount) DESC LIMIT 1) AS top FROM transactions WHERE user_id = ${uid} AND kind='out' AND day BETWEEN ${from} AND ${to}`,
    sql<{ title: string; pct: number }>`SELECT g.title, COALESCE(ROUND(100.0 * COUNT(s.id) FILTER (WHERE s.done) / NULLIF(COUNT(s.id),0)),0)::int AS pct FROM goals g LEFT JOIN goal_steps s ON s.goal_id = g.id WHERE g.user_id = ${uid} AND NOT g.done GROUP BY g.id ORDER BY g.id LIMIT 3`,
  ]);
  const lines: string[] = [];
  let tip = "";
  if (tk[0].total) lines.push(`Vazifalar: <b>${tk[0].done} / ${tk[0].total}</b> bajarildi`);
  if (hb.length) {
    const cnt = new Map(logs.map((l) => [l.habit_id, l.n]));
    const pct = Math.round((logs.reduce((a, l) => a + l.n, 0) / (hb.length * 7)) * 100);
    lines.push(`Odatlar: <b>${pct}%</b>`);
    const best = [...hb].sort((a, b) => (cnt.get(b.id) ?? 0) - (cnt.get(a.id) ?? 0))[0];
    if (best && (cnt.get(best.id) ?? 0) > 0) lines.push(`Eng yaxshisi: <b>${esc(best.name)}</b> — ${cnt.get(best.id)}/7 kun`);
    const worst = [...hb].sort((a, b) => (cnt.get(a.id) ?? 0) - (cnt.get(b.id) ?? 0))[0];
    const worstN = cnt.get(worst.id) ?? 0;
    if (worstN < 5) tip = `\n\n💡 Keyingi hafta uchun: <b>${esc(worst.name)}</b> odatini ${worstN}/7 kun bajardingiz — uni kunning aniq vaqtiga bogʻlab koʻring.`;
  }
  if (moods[0]) lines.push(`Kayfiyat: koʻproq <b>${MOODS[moods[0].mood - 1]}</b>`);
  if (Number(spend[0].total)) lines.push(`Chiqim: <b>${som(Number(spend[0].total))} soʻm</b>${spend[0].top ? `, eng koʻpi ${esc(spend[0].top)}ga` : ""}`);
  goals.forEach((g) => lines.push(`Maqsad: ${esc(g.title)} — <b>${g.pct}%</b>`));
  const zk = await sql<{ total: number; top: string | null }>`SELECT COALESCE(SUM(l.count),0)::int AS total, (SELECT z2.tr FROM zikr_logs l2 JOIN zikrs z2 ON z2.id = l2.zikr_id WHERE z2.user_id = ${uid} AND l2.day BETWEEN ${from} AND ${to} GROUP BY z2.id ORDER BY SUM(l2.count) DESC LIMIT 1) AS top FROM zikr_logs l JOIN zikrs z ON z.id = l.zikr_id WHERE z.user_id = ${uid} AND l.day BETWEEN ${from} AND ${to}`;
  if (zk[0]?.total) lines.push(`Zikr: <b>${zk[0].total}</b> marta${zk[0].top ? ` (eng koʻpi: ${esc(zk[0].top)})` : ""}`);
  if (!lines.length) return null;
  return `📊 <b>Haftalik xulosa</b> · ${from.slice(8)}.${from.slice(5, 7)} – ${to.slice(8)}.${to.slice(5, 7)}\n\n${lines.join("\n")}${tip}`;
}

/** Rus tili: 09:00 dan keyin zaxira 2 kunga yetmasa ogohlantiradi; 20:00 dan keyin bugungi 10 so'z bajarilmagan bo'lsa eslatadi */
async function rusNotices() {
  const t = todayStr();
  const h = hourNow();
  let n = 0;
  if (h >= 9) {
    const low = await sql<{ user_id: string; left: number }>`
      SELECT user_id, COUNT(*) FILTER (WHERE introduced IS NULL)::int AS left FROM words GROUP BY user_id
      HAVING COUNT(*) FILTER (WHERE introduced IS NULL) < ${DAILY_N * 2}`;
    for (const u of low) {
      const c = await sql`INSERT INTO app_state (key, value) VALUES (${`ruslow:${u.user_id}:${t}`}, '1') ON CONFLICT DO NOTHING RETURNING key`;
      if (!c.length) continue;
      const days = Math.floor(u.left / DAILY_N);
      await tg("sendMessage", {
        chat_id: u.user_id,
        parse_mode: "HTML",
        text: `🇷🇺 <b>Rus tili:</b> zaxirada ${u.left} ta soʻz qoldi — ${days === 0 ? "ertaga yangi soʻz yoʻq" : days + " kunga yetadi"}.\n\nYangi soʻzlarni shu yerga yuboring, har qatorga bittadan:\n<code>книга - kitob\nокно - deraza</code>`,
      }).catch(() => {});
      n++;
    }
  }
  if (h >= 20) {
    const pending = await sql<{ user_id: string }>`
      SELECT DISTINCT w.user_id FROM words w
      WHERE NOT EXISTS (SELECT 1 FROM rus_daily d WHERE d.user_id = w.user_id AND d.day = ${t} AND d.passed)`;
    for (const u of pending) {
      const c = await sql`INSERT INTO app_state (key, value) VALUES (${`rusdaily:${u.user_id}:${t}`}, '1') ON CONFLICT DO NOTHING RETURNING key`;
      if (!c.length) continue;
      await tg("sendMessage", {
        chat_id: u.user_id,
        text: "🇷🇺 Bugungi 10 ta rus soʻzi hali bajarilmadi. 2–3 daqiqa vaqt ketadi 💪",
        reply_markup: { inline_keyboard: [[openAppButton("Boshlash")]] },
      }).catch(() => {});
      n++;
    }
  }
  return n;
}

/** Zikr: oraliq ichida har soat boshida (shu soatda maqsadga yetilmagan bo'lsa) eslatadi; oraliq tugaganda kunlik hisobot yuboradi */
async function zikrNotices() {
  const t = todayStr();
  const now = hm(new Date());
  const toMin = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
  const users = await sql<{ id: string; zikr_hourly: number; zikr_from: string; zikr_to: string; hour_n: number }>`
    SELECT u.id, u.zikr_hourly, u.zikr_from, u.zikr_to,
      COALESCE((SELECT SUM(h.count) FROM zikr_hour h JOIN zikrs z ON z.id = h.zikr_id WHERE z.user_id = u.id AND h.hour = date_trunc('hour', now())), 0)::int AS hour_n
    FROM users u WHERE u.zikr_hourly > 0 AND EXISTS (SELECT 1 FROM zikrs z WHERE z.user_id = u.id)`;
  let n = 0;
  for (const u of users) {
    const nm = toMin(now);
    // 1) Soatlik eslatma: soat boshidan 10 daqiqa ichida, oraliq ichida va hali bajarilmagan bo'lsa
    const inWin = nm >= toMin(u.zikr_from) && nm < toMin(u.zikr_to);
    if (inWin && Number(now.slice(3, 5)) < 10 && u.hour_n < u.zikr_hourly) {
      const c = await sql`INSERT INTO app_state (key, value) VALUES (${`zikrh:${u.id}:${t}:${now.slice(0, 2)}`}, '1') ON CONFLICT DO NOTHING RETURNING key`;
      if (c.length) {
        await tg("sendMessage", {
          chat_id: u.id,
          parse_mode: "HTML",
          text: `📿 <b>Soat ${now.slice(0, 2)}:00 zikri</b> — ${u.zikr_hourly} marta\n\nسُبْحَانَ اللّٰهِ · اَلْحَمْدُ لِلّٰهِ · اَللّٰهُ أَكْبَرُ`,
          reply_markup: { inline_keyboard: [[{ text: "📿 Tasbehni ochish", web_app: { url: appUrl() + "/zikr" } }]] },
        }).catch(() => {});
        n++;
      }
    }
    // 2) Kun yakuni hisoboti: oraliq tugagan vaqtdan keyingi 30 daqiqa ichida
    const after = nm - toMin(u.zikr_to);
    if (after >= 0 && after <= 30) {
      const c = await sql`INSERT INTO app_state (key, value) VALUES (${`zikrday:${u.id}:${t}`}, '1') ON CONFLICT DO NOTHING RETURNING key`;
      if (c.length) {
        const rows = await sql<{ tr: string; total: number }>`SELECT z.tr, COALESCE(l.count,0)::int AS total FROM zikrs z LEFT JOIN zikr_logs l ON l.zikr_id = z.id AND l.day = ${t} WHERE z.user_id = ${u.id} ORDER BY total DESC, z.position`;
        const hrs = await sql<{ ok: number }>`SELECT COUNT(*)::int AS ok FROM (SELECT h.hour FROM zikr_hour h JOIN zikrs z ON z.id = h.zikr_id WHERE z.user_id = ${u.id} AND (h.hour AT TIME ZONE 'Asia/Tashkent')::date = ${t} GROUP BY h.hour HAVING SUM(h.count) >= ${u.zikr_hourly}) x`;
        const total = rows.reduce((a, r) => a + r.total, 0);
        const lines = rows.filter((r) => r.total > 0).map((r) => `• ${esc(r.tr)} — <b>${r.total}</b>`).join("\n");
        const hoursAll = Math.max(1, Math.floor((toMin(u.zikr_to) - toMin(u.zikr_from)) / 60));
        await tg("sendMessage", {
          chat_id: u.id,
          parse_mode: "HTML",
          text: `🌙 <b>Bugungi zikr hisoboti</b>\n\nJami: <b>${total}</b> marta\nSoatlik maqsad: <b>${hrs[0].ok}/${hoursAll}</b> soat bajarildi\n\n${lines || "Bugun zikr yozilmadi."}`,
          reply_markup: { inline_keyboard: [[{ text: "📊 Toʻliq hisobot", web_app: { url: appUrl() + "/zikr?p=hafta" } }]] },
        }).catch(() => {});
        n++;
      }
    }
  }
  return n;
}

async function claim(key: string) {
  const c = await sql`INSERT INTO app_state (key, value) VALUES (${key}, '1') ON CONFLICT DO NOTHING RETURNING key`;
  return c.length > 0;
}
const toMin = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));

/** Sog'liq: har kuni uyqu so'rash, haftada bir vazn so'rash, oy boshida solishtirma */
async function healthNotices() {
  const t = todayStr();
  const now = hm(new Date());
  const nm = toMin(now);
  const wd = weekdayIndex(t);
  const users = await sql<{ id: string; sleep_ask: string; weight_day: number }>`SELECT id, sleep_ask, weight_day FROM users`;
  let n = 0;
  for (const u of users) {
    const d = nm - toMin(u.sleep_ask);
    if (d >= 0 && d <= 30 && (await claim(`asks:${u.id}:${t}`))) {
      const has = await sql`SELECT 1 FROM sleeps WHERE user_id = ${u.id} AND day = ${t}`;
      if (!has.length) {
        await tg("sendMessage", {
          chat_id: u.id,
          text: "😴 Kecha necha soat uxladingiz?",
          reply_markup: { inline_keyboard: [[4, 5, 6, 7].map((h) => ({ text: `${h}`, callback_data: `sleep:${h}` })), [8, 9, 10, 11].map((h) => ({ text: `${h}`, callback_data: `sleep:${h}` })), [{ text: "Boshqa — yozib yuboring: uyqu 6.5", callback_data: "noop" }]] },
        }).catch(() => {});
        n++;
      }
    }
    if (wd === u.weight_day && nm >= toMin("08:00") && nm <= toMin("08:30") && (await claim(`askw:${u.id}:${t}`))) {
      await tg("sendMessage", { chat_id: u.id, parse_mode: "HTML", text: "⚖️ <b>Haftalik vazn kuni!</b>\nTarozida tortilib, natijani shu yerga yozing, masalan: <code>72.5</code>\nBoʻyingiz oʻzgargan boʻlsa: <code>boʻy 178</code>" }).catch(() => {});
      n++;
    }
    if (t.endsWith("-01") && nm >= toMin("09:00") && nm <= toMin("09:30") && (await claim(`healthm:${u.id}:${t}`))) {
      const [c0, c1] = monthBounds(t, 1), [p0, p1] = monthBounds(t, 2);
      const cur = await monthStats(u.id, c0, c1), prev = await monthStats(u.id, p0, p1);
      if (cur.nights || cur.wLast != null) {
        const fmt = (a: number | null, b: number | null, unit: string) => (a == null ? "—" : `${a} ${unit}${b != null ? ` (${a - b >= 0 ? "+" : ""}${Math.round((a - b) * 10) / 10})` : ""}`);
        await tg("sendMessage", {
          chat_id: u.id,
          parse_mode: "HTML",
          text: `📅 <b>Oylik sogʻliq hisoboti</b>\n(oldingi oy bilan solishtirganda)\n\n😴 Oʻrtacha uyqu: <b>${fmt(cur.sleepAvg, prev.sleepAvg, "soat")}</b>\n🌙 6 soatdan kam tunlar: <b>${cur.short}</b> (oldin ${prev.short})\n⚖️ Vazn: <b>${fmt(cur.wLast, prev.wLast, "kg")}</b>`,
          reply_markup: { inline_keyboard: [[{ text: "📊 Batafsil", web_app: { url: appUrl() + "/soglik" } }]] },
        }).catch(() => {});
        n++;
      }
    }
  }
  return n;
}

/** Namoz vaqti kirganda eslatma; juma kuni 10:30 da juma namozi haqida */
async function prayerNotices() {
  const t = todayStr();
  const now = hm(new Date());
  const nm = toMin(now);
  const users = await sql<{ id: string; prayer_region: string }>`SELECT id, prayer_region FROM users WHERE prayer_on`;
  let n = 0;
  for (const u of users) {
    const times = await prayerTimes(u.prayer_region, t);
    if (!times) continue;
    const friday = weekdayIndex(t) === 5;
    for (const [k, name] of NAMES) {
      const d = nm - toMin(times[k]);
      if (d < 0 || d > 10) continue;
      if (!(await claim(`namoz:${u.id}:${t}:${k}`))) continue;
      const label = friday && k === "peshin" ? "Juma namozi vaqti" : `${name} namozi vaqti kirdi`;
      await tg("sendMessage", { chat_id: u.id, parse_mode: "HTML", text: `🕌 <b>${label}</b> — ${times[k]}\n<i>${esc(u.prayer_region)}</i>` }).catch(() => {});
      n++;
    }
    if (friday && nm >= toMin("10:30") && nm <= toMin("11:00") && (await claim(`juma:${u.id}:${t}`))) {
      await tg("sendMessage", {
        chat_id: u.id,
        parse_mode: "HTML",
        text: `🕌 <b>Bugun Juma muborak!</b>\n\nJuma namozi peshin vaqtida — <b>${times.peshin}</b> (${esc(u.prayer_region)}).\n\n• Gʻusl qilish, toza kiyim, xushboʻy\n• Masjidga ertaroq borish\n• Kahf surasini oʻqish\n• Salovotni koʻpaytirish: <i>Allohumma solli ala Muhammad</i>`,
        reply_markup: { inline_keyboard: [[{ text: "📿 Salovot aytish", web_app: { url: appUrl() + "/zikr" } }]] },
      }).catch(() => {});
      n++;
    }
  }
  return n;
}

/** Pul: har kuni 21:30 da kunlik xarajatlar; har oyning 1-kuni 09:30 da oylik hisobot (oldingi oy bilan solishtirib) */
async function moneyNotices() {
  const t = todayStr();
  const nm = toMin(hm(new Date()));
  const users = await sql<{ id: string }>`SELECT id FROM users`;
  const f = (n: number) => som(n);
  let n = 0;
  for (const u of users) {
    if (nm >= toMin("21:30") && nm <= toMin("22:00") && (await claim(`pulday:${u.id}:${t}`))) {
      const { rows, total } = await dayTotal(u.id, t);
      const anyTx = await sql`SELECT 1 FROM transactions WHERE user_id = ${u.id} LIMIT 1`;
      if (!anyTx.length && !rows.length) continue;
      const lines = rows.map((r) => `• ${esc(r.bolim || r.note || "Xarajat")} — ${f(Number(r.amount))}`).join("\n");
      await tg("sendMessage", {
        chat_id: u.id,
        parse_mode: "HTML",
        text: rows.length
          ? `💸 <b>Bugungi xarajatlar</b>\n\n${lines}\n\nJami: <b>${f(total)} soʻm</b>\n\nYozilmagani boʻlsa, shu yerga yozing: <code>taksi 15000</code>`
          : `💸 Bugun xarajat yozilmadi. Boʻlgan boʻlsa, shu yerga yozing:\n<code>tushlik 35000</code>\n<code>taksi 15 ming</code>`,
        reply_markup: { inline_keyboard: [[{ text: "📊 Hamyon", web_app: { url: appUrl() + "/hamyon" } }]] },
      }).catch(() => {});
      n++;
    }
    if (t.endsWith("-01") && nm >= toMin("09:30") && nm <= toMin("10:00") && (await claim(`pulmonth:${u.id}:${t}`))) {
      const [c0, c1] = monthBounds(t, 1), [p0, p1] = monthBounds(t, 2);
      const cur = await monthCats(u.id, c0, c1), prev = await monthCats(u.id, p0, p1);
      if (!cur.length) continue;
      const total = cur.reduce((a, c) => a + Number(c.total), 0);
      const ptotal = prev.reduce((a, c) => a + Number(c.total), 0);
      const pm = new Map(prev.map((c) => [c.bolim, Number(c.total)]));
      const [inc] = await sql<{ s: string }>`SELECT COALESCE(SUM(amount),0) AS s FROM transactions WHERE user_id = ${u.id} AND kind = 'in' AND day >= ${c0} AND day < ${c1}`;
      const lines = cur.slice(0, 12).map((c) => {
        const v = Number(c.total), p = pm.get(c.bolim);
        const d = p ? Math.round(((v - p) / p) * 100) : null;
        return `• ${esc(c.bolim)} — <b>${f(v)}</b> (${Math.round((v / total) * 100)}%)${d != null ? ` ${d >= 0 ? "▲" : "▼"}${Math.abs(d)}%` : ""}`;
      }).join("\n");
      const dim = new Date(Date.UTC(Number(c0.slice(0, 4)), Number(c0.slice(5, 7)), 0)).getUTCDate();
      await tg("sendMessage", {
        chat_id: u.id,
        parse_mode: "HTML",
        text: `📊 <b>Oylik xarajat hisoboti</b>\n\nJami chiqim: <b>${f(total)} soʻm</b>${ptotal ? ` (oldingi oy ${f(ptotal)}, ${total >= ptotal ? "▲" : "▼"}${Math.abs(Math.round(((total - ptotal) / ptotal) * 100))}%)` : ""}\nKirim: <b>${f(Number(inc.s))} soʻm</b>\nKuniga oʻrtacha: <b>${f(total / dim)} soʻm</b>\n\n<b>Nimaga ketdi:</b>\n${lines}`,
        reply_markup: { inline_keyboard: [[{ text: "📊 Batafsil", web_app: { url: appUrl() + "/hamyon?m=" + c0.slice(0, 7) } }]] },
      }).catch(() => {});
      n++;
    }
  }
  return n;
}

/** Ehson: kunda bir marta. Qilinmaguncha har 6 soatda (08:00, 14:00, 20:00) eslatadi; oy boshida hisobot */
async function ehsonNotices() {
  const t = todayStr();
  const nm = toMin(hm(new Date()));
  const users = await sql<{ id: string }>`SELECT id FROM users`;
  let n = 0;
  for (const u of users) {
    for (const [i, h] of EHSON_HOURS.entries()) {
      if (nm < toMin(h) || nm > toMin(h) + 20) continue;
      if (await ehsonDone(u.id, t)) break;
      if (!(await claim(`ehson:${u.id}:${t}:${h}`))) continue;
      await tg("sendMessage", {
        chat_id: u.id,
        parse_mode: "HTML",
        text: i === 0
          ? `🕊️ <b>Bugungi ehson</b>\nBugun ehson qilishni unutmang. Qilganingizda pastdagi tugmani bosing yoki yozing: <code>ehson 10000</code>`
          : `🕊️ <b>Bugun ehson qildingizmi?</b>\nHali qayd etilmadi. Qilgan boʻlsangiz tugmani bosing${i === EHSON_HOURS.length - 1 ? " — kun tugashiga oz qoldi" : ""}.`,
        reply_markup: { inline_keyboard: [[{ text: "🤲 Ehson qildim", callback_data: "ehson:0" }], [{ text: "📊 Ehson hisoboti", web_app: { url: appUrl() + "/ehson" } }]] },
      }).catch(() => {});
      n++;
    }
    if (t.endsWith("-01") && nm >= toMin("09:40") && nm <= toMin("10:10") && (await claim(`ehsonm:${u.id}:${t}`))) {
      const [c0, c1] = monthBounds(t, 1), [p0, p1] = monthBounds(t, 2);
      const cur = await ehsonStats(u.id, c0, c1), prev = await ehsonStats(u.id, p0, p1);
      if (!cur.times && !prev.times) continue;
      const dim = new Date(Date.UTC(Number(c0.slice(0, 4)), Number(c0.slice(5, 7)), 0)).getUTCDate();
      await tg("sendMessage", {
        chat_id: u.id,
        parse_mode: "HTML",
        text: `🤲 <b>Oylik ehson hisoboti</b>\n\nEhson qilingan kunlar: <b>${cur.days}/${dim}</b> (${Math.round((cur.days / dim) * 100)}%)\nJami: <b>${cur.times} marta</b>${cur.total ? `, <b>${som(cur.total)} soʻm</b>` : ""}${prev.times ? `\n\nOldingi oy: ${prev.days} kun${prev.total ? `, ${som(prev.total)} soʻm` : ""}` : ""}`,
        reply_markup: { inline_keyboard: [[{ text: "📊 Batafsil", web_app: { url: appUrl() + "/ehson" } }]] },
      }).catch(() => {});
      n++;
    }
  }
  return n;
}

/** Muhim sanalar: 7 kun, 1 kun oldin va o'sha kuni 08:30 da eslatadi */
async function dateNotices() {
  const t = todayStr();
  const nm = toMin(hm(new Date()));
  if (nm < toMin("08:30") || nm > toMin("09:00")) return 0;
  const users = await sql<{ id: string }>`SELECT DISTINCT user_id::text AS id FROM important_dates UNION SELECT DISTINCT user_id::text FROM exam_subjects WHERE exam_date IS NOT NULL`;
  let n = 0;
  for (const u of users) {
    const due = (await listDates(u.id, t)).filter((d) => d.remind && [0, 1, 7].includes(d.left));
    if (!due.length || !(await claim(`sana:${u.id}:${t}`))) continue;
    const lines = due.map((d) => `${d.emoji} <b>${esc(d.title)}</b> — ${d.left === 0 ? "bugun!" : d.left === 1 ? "ertaga" : "7 kundan keyin"}${d.years ? ` (${d.years} yil)` : ""}`).join("\n");
    await tg("sendMessage", {
      chat_id: u.id,
      parse_mode: "HTML",
      text: `⏳ <b>Muhim sanalar</b>\n\n${lines}`,
      reply_markup: { inline_keyboard: [[{ text: "📅 Barcha sanalar", web_app: { url: appUrl() + "/sanalar" } }]] },
    }).catch(() => {});
    n++;
  }
  return n;
}

/** Har tong 07:00 da kun iqtibosi */
async function quoteNotices() {
  const t = todayStr();
  const nm = toMin(hm(new Date()));
  if (nm < toMin("07:00") || nm > toMin("07:30")) return 0;
  const q = quoteOfDay(t);
  const users = await sql<{ id: string }>`SELECT id FROM users`;
  let n = 0;
  for (const u of users) {
    if (!(await claim(`iqtibos:${u.id}:${t}`))) continue;
    await tg("sendMessage", {
      chat_id: u.id,
      parse_mode: "HTML",
      text: `☀️ <b>Xayrli tong!</b>\n\n✨ <i>“${esc(q.t)}”</i>${q.a ? `\n— ${esc(q.a)}` : ""}\n\nBugun ham oldinga! 💪`,
      reply_markup: { inline_keyboard: [[openAppButton("Kunni boshlash")]] },
    }).catch(() => {});
    n++;
  }
  return n;
}

/** Yandex Pro: oy boshida (1-kuni 09:50) oylik hisobot */
async function yandexNotices() {
  const t = todayStr();
  const nm = toMin(hm(new Date()));
  if (!t.endsWith("-01") || nm < toMin("09:50") || nm > toMin("10:20")) return 0;
  const users = await sql<{ id: string }>`SELECT DISTINCT user_id::text AS id FROM yx_entries`;
  let n = 0;
  for (const u of users) {
    const [c0, c1] = monthBounds(t, 1), [p0, p1] = monthBounds(t, 2);
    const cur = await yxStats(u.id, c0, c1), prev = await yxStats(u.id, p0, p1);
    if (!cur.income && !cur.exp) continue;
    if (!(await claim(`yxm:${u.id}:${t}`))) continue;
    const ch = prev.net ? Math.round(((cur.net - prev.net) / Math.abs(prev.net)) * 100) : null;
    await tg("sendMessage", {
      chat_id: u.id,
      parse_mode: "HTML",
      text: `🚕 <b>Yandex Pro — oylik hisobot</b>\n\nDaromad: <b>${som(cur.income)}</b>\nXarajat: <b>${som(cur.exp)}</b>\nSof foyda: <b>${som(cur.net)} soʻm</b>${ch != null ? ` (${ch >= 0 ? "▲" : "▼"}${Math.abs(ch)}%)` : ""}\n\nIsh kunlari: ${cur.days}${cur.days ? ` · kuniga ≈ ${som(Math.round(cur.income / cur.days))}` : ""}${cur.orders ? `\nBuyurtmalar: ${cur.orders}` : ""}${cur.hours ? `\n1 soatga ≈ ${som(Math.round(cur.income / cur.hours))}` : ""}`,
      reply_markup: { inline_keyboard: [[{ text: "📊 Batafsil", web_app: { url: appUrl() + "/yandex" } }]] },
    }).catch(() => {});
    n++;
  }
  return n;
}
