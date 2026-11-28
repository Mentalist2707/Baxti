import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { upsertUser } from "@/lib/auth";
import { appUrl, esc, openAppButton, tg } from "@/lib/telegram";
import { addWords, DAILY_N, parseWordLines, stockLeft } from "@/lib/rus";
import { addTxRow, dayTotal, parseExpense } from "@/lib/money";
import { addEhson, ehsonDone, ehsonStats, parseEhson } from "@/lib/ehson";
import { addYx, parseYandex, yxStats } from "@/lib/yandex";
import { listBooks, forecast, parseReading, setPage } from "@/lib/books";
import { niceDate, todayStr } from "@/lib/time";
import { bmi, bmiLabel, parseHealth, saveHeight, saveSleep, saveWeight } from "@/lib/health";

type Update = {
  message?: { chat: { id: number }; from?: { id: number; first_name?: string; username?: string }; text?: string };
  callback_query?: { id: string; from: { id: number }; data?: string; message?: { chat: { id: number }; message_id: number } };
};

export async function POST(req: Request) {
  if (req.headers.get("x-telegram-bot-api-secret-token") !== process.env.WEBHOOK_SECRET) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const u: Update = await req.json();
  try {
    if (u.message?.from) await onMessage(u.message as Required<NonNullable<Update["message"]>>);
    if (u.callback_query) await onCallback(u.callback_query);
  } catch (e) {
    console.error("bot", e);
  }
  return NextResponse.json({ ok: true });
}

async function onMessage(m: { chat: { id: number }; from: { id: number; first_name?: string; username?: string }; text?: string }) {
  await upsertUser(m.from);
  const text = (m.text || "").trim();
  if (!text) return;
  if (text.startsWith("/start") || text === "/menu") {
    await tg("sendMessage", {
      chat_id: m.chat.id,
      parse_mode: "HTML",
      text: `Salom${m.from.first_name ? ", " + esc(m.from.first_name) : ""}! 👋\n\n<b>Baxti</b> — vazifalar, eslatmalar, odatlar, maqsadlar, kundalik va hamyon bir joyda.\n\n• Pastdagi <b>Baxti</b> tugmasi ilovani ochadi.\n• Menga oddiy xabar yozsangiz — u <b>vazifa</b> boʻlib bugungi roʻyxatga tushadi.\n• Eslatmalar vaqti kelganda shu yerga keladi, har yakshanba esa haftalik xulosa.`,
      reply_markup: { inline_keyboard: [[openAppButton()]] },
    });
    return;
  }
  if (text.startsWith("/")) {
    await tg("sendMessage", { chat_id: m.chat.id, text: "Buyruq: /start", reply_markup: { inline_keyboard: [[openAppButton()]] } });
    return;
  }
  const yx = parseYandex(text);
  if (yx) {
    const yid = await addYx(m.from.id, yx);
    const t = todayStr();
    const [d, mo] = await Promise.all([yxStats(m.from.id, t, "9999-12-31"), yxStats(m.from.id, t.slice(0, 8) + "01", "9999-12-31")]);
    const f = (n: number) => n.toLocaleString("ru-RU").replace(/\u00a0|,/g, " ");
    const head = yx.kind === "in"
      ? `🚕 Yandex Pro: +${f(yx.amount)} soʻm${yx.orders ? ` · ${yx.orders} buyurtma` : ""}${yx.hours ? ` · ${yx.hours} soat` : ""}`
      : `⛽ Taksi xarajati (${yx.cat}): −${f(yx.amount)} soʻm`;
    await tg("sendMessage", {
      chat_id: m.chat.id,
      text: `${head}\n\nBugun: ${f(d.income)} daromad${d.exp ? `, ${f(d.exp)} xarajat → sof ${f(d.net)}` : ""}\nShu oy sof: ${f(mo.net)} soʻm`,
      reply_markup: { inline_keyboard: [[{ text: "↩ Bekor qilish", callback_data: `yxdel:${yid}` }, { text: "📊 Hisobot", web_app: { url: appUrl() + "/yandex" } }]] },
    });
    return;
  }
  const eh = parseEhson(text);
  if (eh) {
    const eid = await addEhson(m.from.id, eh.amount, eh.note);
    await tg("sendMessage", { chat_id: m.chat.id, text: await ehsonReply(m.from.id, eh.amount), reply_markup: { inline_keyboard: [[{ text: "↩ Bekor qilish", callback_data: `ehdel:${eid}` }, { text: "📊 Ehson", web_app: { url: appUrl() + "/ehson" } }]] } });
    return;
  }
  const rd = parseReading(text);
  if (rd) {
    const b = (await listBooks(m.from.id)).filter((x) => x.status === "reading")[0];
    if (!b) {
      await tg("sendMessage", { chat_id: m.chat.id, text: "Hozir oʻqilayotgan kitob yoʻq. Ilovada qoʻshing.", reply_markup: { inline_keyboard: [[{ text: "📖 Kitoblar", web_app: { url: appUrl() + "/kitoblar" } }]] } });
      return;
    }
    const r = await setPage(m.from.id, b.id, rd.abs ? rd.pages : b.current_page + rd.pages);
    const nb = (await listBooks(m.from.id)).find((x) => x.id === b.id)!;
    const f = forecast(nb);
    const txt = r?.fin
      ? `🎉 «${b.title}» tugatildi! Tabriklayman.`
      : `📖 «${b.title}»: ${nb.current_page}${nb.total_pages ? `/${nb.total_pages} bet (${f.pct}%)` : "-bet"}${r && r.delta > 0 ? `\nBugun +${r.delta} bet` : ""}${f.eta ? `\nTaxminan ${niceDate(f.eta)} tugaysiz (${f.pace} bet/kun)` : nb.total_pages ? "" : "\nTugash sanasini hisoblash uchun ilovada jami bet sonini kiriting."}`;
    await tg("sendMessage", { chat_id: m.chat.id, text: txt, reply_markup: { inline_keyboard: [[{ text: "📖 Kitoblar", web_app: { url: appUrl() + "/kitoblar" } }]] } });
    return;
  }
  let h = parseHealth(text);
  if (!h && /^\d{2,3}([.,]\d)?$/.test(text)) {
    const asked = await sql`SELECT 1 FROM app_state WHERE key = ${`askw:${m.from.id}:${todayStr()}`}`;
    if (asked.length) h = { kind: "weight", value: Number(text.replace(",", ".")) };
  }
  if (h) {
    const ok = h.kind === "weight" ? await saveWeight(m.from.id, h.value) : h.kind === "sleep" ? await saveSleep(m.from.id, h.value) : await saveHeight(m.from.id, h.value);
    let reply = ok ? (h.kind === "weight" ? `⚖️ Vazn saqlandi: ${h.value} kg` : h.kind === "sleep" ? `😴 Uyqu saqlandi: ${h.value} soat` : `📏 Boʻy saqlandi: ${h.value} sm`) : "Qiymat notoʻgʻri koʻrinadi, qayta yozing.";
    if (ok && h.kind !== "sleep") {
      const [u] = await sql<{ height_cm: string | null; kg: string | null }>`SELECT height_cm, (SELECT kg FROM weights WHERE user_id = ${m.from.id} ORDER BY day DESC LIMIT 1) AS kg FROM users WHERE id = ${m.from.id}`;
      const b = bmi(u?.kg ? Number(u.kg) : null, u?.height_cm ? Number(u.height_cm) : null);
      if (b) reply += `\nTMI: ${b} — ${bmiLabel(b)}`;
    }
    await tg("sendMessage", { chat_id: m.chat.id, text: reply, reply_markup: { inline_keyboard: [[{ text: "📊 Sogʻliq", web_app: { url: appUrl() + "/soglik" } }]] } });
    return;
  }
  const ex = parseExpense(text);
  if (ex) {
    const txId = await addTxRow(m.from.id, ex.kind, ex.amount, ex.label);
    const { total } = await dayTotal(m.from.id, todayStr());
    const f = (n: number) => n.toLocaleString("ru-RU").replace(/\u00a0|,/g, " ");
    await tg("sendMessage", {
      chat_id: m.chat.id,
      text: ex.kind === "in" ? `💰 Kirim saqlandi: ${ex.label} — ${f(ex.amount)} soʻm` : `💸 ${ex.label} — ${f(ex.amount)} soʻm saqlandi\nBugun jami xarajat: ${f(total)} soʻm`,
      reply_markup: { inline_keyboard: [[{ text: "↩ Bekor qilish", callback_data: `txdel:${txId}` }, { text: "📊 Hamyon", web_app: { url: appUrl() + "/hamyon" } }]] },
    });
    return;
  }
  const pairs = parseWordLines(text);
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).length;
  if (pairs.length && pairs.length >= Math.ceil(lines / 2)) {
    const added = await addWords(m.from.id, pairs);
    const left = await stockLeft(m.from.id);
    await tg("sendMessage", {
      chat_id: m.chat.id,
      text: `🇷🇺 Rus tili: ${added} ta yangi soʻz zaxiraga qoʻshildi${added < pairs.length ? ` (${pairs.length - added} tasi avval bor edi)` : ""}.\nZaxirada: ${left} ta soʻz — ${Math.floor(left / DAILY_N)} kunga yetadi.`,
      reply_markup: { inline_keyboard: [[openAppButton("Rus tili")]] },
    });
    return;
  }
  const [row] = await sql<{ id: number }>`INSERT INTO tasks (user_id, title, due_date) VALUES (${m.from.id}, ${text.slice(0, 500)}, ${todayStr()}) RETURNING id`;
  await tg("sendMessage", {
    chat_id: m.chat.id,
    text: `✅ Bugungi vazifalarga qoʻshildi:\n${text.slice(0, 200)}`,
    reply_markup: { inline_keyboard: [[{ text: "Bajarildi", callback_data: `task:${row.id}` }, openAppButton("Ochish")]] },
  });
}

async function onCallback(q: NonNullable<Update["callback_query"]>) {
  const [kind, idStr] = (q.data || "").split(":");
  const id = Number((idStr || "").replace(",", "."));
  const uid = q.from.id;
  let answer = "";
  if (kind === "rdone") {
    await sql`UPDATE reminders SET active = (repeat <> 'none') WHERE id = ${id} AND user_id = ${uid}`;
    answer = "Bajarildi ✅";
  } else if (kind === "rsnooze") {
    await sql`UPDATE reminders SET remind_at = now() + interval '10 minutes', active = true WHERE id = ${id} AND user_id = ${uid}`;
    answer = "10 daqiqadan keyin yana eslataman ⏰";
  } else if (kind === "txdel") {
    await sql`DELETE FROM transactions WHERE id = ${id} AND user_id = ${uid}`;
    answer = "Bekor qilindi ↩";
  } else if (kind === "sleep") {
    await saveSleep(uid, id);
    answer = `😴 ${id} soat — saqlandi`;
  } else if (kind === "yxdel") {
    const { deleteYx } = await import("@/lib/yandex");
    await deleteYx(uid, String(id));
    answer = "Bekor qilindi ↩";
  } else if (kind === "ehson") {
    if (!(await ehsonDone(uid))) await addEhson(uid, 0, null);
    answer = "🤲 Ehson qayd etildi. Alloh qabul qilsin!";
  } else if (kind === "ehdel") {
    await sql`DELETE FROM ehson WHERE id = ${id} AND user_id = ${uid}`;
    answer = "Bekor qilindi ↩";
  } else if (kind === "task") {
    await sql`UPDATE tasks SET done = true, done_at = now() WHERE id = ${id} AND user_id = ${uid}`;
    answer = "Vazifa bajarildi ✅";
  }
  await tg("answerCallbackQuery", { callback_query_id: q.id, text: answer });
  if (q.message && answer) {
    await tg("editMessageReplyMarkup", { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [[{ text: answer, callback_data: "noop" }]] } }).catch(() => {});
  }
}

async function ehsonReply(uid: number, amount: number) {
  const t = todayStr();
  const st = await ehsonStats(uid, t.slice(0, 8) + "01", "9999-12-31");
  const f = (n: number) => n.toLocaleString("ru-RU").replace(/\u00a0|,/g, " ");
  return `🤲 Ehson qayd etildi${amount ? `: ${f(amount)} soʻm` : ""}. Alloh qabul qilsin!\nShu oy: ${st.days} kun${st.total ? `, jami ${f(st.total)} soʻm` : ""}.\nBugun boshqa eslatmayman.`;
}
