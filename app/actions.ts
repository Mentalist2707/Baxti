"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { requireUser, COOKIE } from "@/lib/auth";
import { addDays, tashkentToDate, todayStr } from "@/lib/time";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const opt = (fd: FormData, k: string) => s(fd, k) || null;
const num = (fd: FormData, k: string) => Number(s(fd, k).replace(/[^\d]/g, "")) || 0;
const id = (fd: FormData) => Number(s(fd, "id"));
const done = () => revalidatePath("/", "layout");

/* ---------- Vazifalar ---------- */
export async function addTask(fd: FormData) {
  const uid = await requireUser();
  const title = s(fd, "title");
  if (!title) return;
  const day = opt(fd, "due_date") ?? (s(fd, "when") === "ertaga" ? addDays(todayStr(), 1) : todayStr());
  await sql`INSERT INTO tasks (user_id, title, bolim, due_date, due_time) VALUES (${uid}, ${title}, ${opt(fd, "bolim")}, ${day}, ${opt(fd, "due_time")})`;
  done();
}
export async function toggleTask(fd: FormData) {
  const uid = await requireUser();
  await sql`UPDATE tasks SET done = NOT done, done_at = CASE WHEN done THEN NULL ELSE now() END WHERE id = ${id(fd)} AND user_id = ${uid}`;
  done();
}
export async function deleteTask(fd: FormData) {
  const uid = await requireUser();
  await sql`DELETE FROM tasks WHERE id = ${id(fd)} AND user_id = ${uid}`;
  done();
}
export async function moveYesterday() {
  const uid = await requireUser();
  const t = todayStr();
  await sql`UPDATE tasks SET due_date = ${t} WHERE user_id = ${uid} AND NOT done AND due_date < ${t}`;
  done();
}

/* ---------- Eslatmalar ---------- */
export async function addReminder(fd: FormData) {
  const uid = await requireUser();
  const text = s(fd, "text");
  if (!text) return;
  const at = remindAt(fd);
  const repeat = ["daily", "weekly"].includes(s(fd, "repeat")) ? s(fd, "repeat") : "none";
  await sql`INSERT INTO reminders (user_id, text, bolim, remind_at, repeat) VALUES (${uid}, ${text}, ${opt(fd, "bolim")}, ${at.toISOString()}, ${repeat})`;
  done();
}
function remindAt(fd: FormData): Date {
  const quick = s(fd, "quick");
  if (quick === "1h") return new Date(Date.now() + 3600_000);
  if (quick === "evening") return tashkentToDate(todayStr(), "20:00");
  if (quick === "morning") return tashkentToDate(addDays(todayStr(), 1), "09:00");
  return tashkentToDate(s(fd, "day") || todayStr(), s(fd, "time") || "09:00");
}
export async function reminderDone(fd: FormData) {
  const uid = await requireUser();
  await sql`UPDATE reminders SET
      active = (repeat <> 'none'),
      remind_at = CASE repeat WHEN 'daily' THEN remind_at + interval '1 day' * GREATEST(1, CEIL(EXTRACT(EPOCH FROM (now() - remind_at)) / 86400.0))
                              WHEN 'weekly' THEN remind_at + interval '7 days' * GREATEST(1, CEIL(EXTRACT(EPOCH FROM (now() - remind_at)) / 604800.0))
                              ELSE remind_at END
    WHERE id = ${id(fd)} AND user_id = ${uid}`;
  done();
}
export async function deleteReminder(fd: FormData) {
  const uid = await requireUser();
  await sql`DELETE FROM reminders WHERE id = ${id(fd)} AND user_id = ${uid}`;
  done();
}

/* ---------- Yozuvlar ---------- */
export async function saveNote(fd: FormData) {
  const uid = await requireUser();
  const nid = id(fd);
  const title = s(fd, "title"), body = s(fd, "body"), bolim = opt(fd, "bolim"), pinned = s(fd, "pinned") === "on";
  if (nid) {
    await sql`UPDATE notes SET title = ${title}, body = ${body}, bolim = ${bolim}, pinned = ${pinned}, updated_at = now() WHERE id = ${nid} AND user_id = ${uid}`;
  } else if (title || body) {
    await sql`INSERT INTO notes (user_id, title, body, bolim, pinned) VALUES (${uid}, ${title}, ${body}, ${bolim}, ${pinned})`;
  }
  done();
  redirect("/yozuvlar");
}
export async function deleteNote(fd: FormData) {
  const uid = await requireUser();
  await sql`DELETE FROM notes WHERE id = ${id(fd)} AND user_id = ${uid}`;
  done();
  redirect("/yozuvlar");
}

/* ---------- Odatlar ---------- */
export async function addHabit(fd: FormData) {
  const uid = await requireUser();
  const name = s(fd, "name");
  if (!name) return;
  await sql`INSERT INTO habits (user_id, name, icon, target, goal_id) VALUES (${uid}, ${name}, ${s(fd, "icon") || "star"}, ${opt(fd, "target")}, ${Number(s(fd, "goal_id")) || null})`;
  done();
}
export async function toggleHabit(fd: FormData) {
  const uid = await requireUser();
  const hid = id(fd);
  const day = s(fd, "day") || todayStr();
  const own = await sql`SELECT 1 FROM habits WHERE id = ${hid} AND user_id = ${uid}`;
  if (!own.length) return;
  const del = await sql`DELETE FROM habit_logs WHERE habit_id = ${hid} AND day = ${day} RETURNING 1`;
  if (!del.length) await sql`INSERT INTO habit_logs (habit_id, day) VALUES (${hid}, ${day}) ON CONFLICT DO NOTHING`;
  done();
}
export async function deleteHabit(fd: FormData) {
  const uid = await requireUser();
  await sql`DELETE FROM habits WHERE id = ${id(fd)} AND user_id = ${uid}`;
  done();
}

/* ---------- Maqsadlar ---------- */
export async function addGoal(fd: FormData) {
  const uid = await requireUser();
  const title = s(fd, "title");
  if (!title) return;
  const [g] = await sql<{ id: number }>`INSERT INTO goals (user_id, title, deadline) VALUES (${uid}, ${title}, ${opt(fd, "deadline")}) RETURNING id`;
  const steps = s(fd, "steps").split("\n").map((x) => x.trim()).filter(Boolean);
  for (let i = 0; i < steps.length; i++) await sql`INSERT INTO goal_steps (goal_id, title, position) VALUES (${g.id}, ${steps[i]}, ${i})`;
  done();
}
export async function addStep(fd: FormData) {
  const uid = await requireUser();
  const gid = Number(s(fd, "goal_id"));
  const title = s(fd, "title");
  if (!title) return;
  await sql`INSERT INTO goal_steps (goal_id, title, position)
    SELECT ${gid}, ${title}, COALESCE(MAX(position), -1) + 1 FROM goal_steps WHERE goal_id = ${gid}
    AND EXISTS (SELECT 1 FROM goals WHERE id = ${gid} AND user_id = ${uid})`;
  done();
}
export async function toggleStep(fd: FormData) {
  const uid = await requireUser();
  await sql`UPDATE goal_steps SET done = NOT done WHERE id = ${id(fd)} AND goal_id IN (SELECT id FROM goals WHERE user_id = ${uid})`;
  done();
}
export async function deleteGoal(fd: FormData) {
  const uid = await requireUser();
  await sql`DELETE FROM goals WHERE id = ${id(fd)} AND user_id = ${uid}`;
  done();
}

/* ---------- Kundalik ---------- */
export async function setMood(fd: FormData) {
  const uid = await requireUser();
  const mood = Math.min(5, Math.max(1, num(fd, "mood")));
  await sql`INSERT INTO journal (user_id, day, mood) VALUES (${uid}, ${todayStr()}, ${mood})
    ON CONFLICT (user_id, day) DO UPDATE SET mood = EXCLUDED.mood, updated_at = now()`;
  done();
}
export async function saveJournal(fd: FormData) {
  const uid = await requireUser();
  const day = s(fd, "day") || todayStr();
  const mood = num(fd, "mood") || null;
  await sql`INSERT INTO journal (user_id, day, mood, grateful, learned) VALUES (${uid}, ${day}, ${mood}, ${opt(fd, "grateful")}, ${opt(fd, "learned")})
    ON CONFLICT (user_id, day) DO UPDATE SET mood = COALESCE(EXCLUDED.mood, journal.mood), grateful = EXCLUDED.grateful, learned = EXCLUDED.learned, updated_at = now()`;
  done();
}

/* ---------- Hamyon ---------- */
export async function addTx(fd: FormData) {
  const uid = await requireUser();
  const amount = num(fd, "amount");
  if (!amount) return;
  const kind = s(fd, "kind") === "in" ? "in" : "out";
  await sql`INSERT INTO transactions (user_id, amount, kind, bolim, note, day) VALUES (${uid}, ${amount}, ${kind}, ${opt(fd, "bolim")}, ${opt(fd, "note")}, ${s(fd, "day") || todayStr()})`;
  done();
}
export async function deleteTx(fd: FormData) {
  const uid = await requireUser();
  await sql`DELETE FROM transactions WHERE id = ${id(fd)} AND user_id = ${uid}`;
  done();
}
export async function addDebt(fd: FormData) {
  const uid = await requireUser();
  const amount = num(fd, "amount");
  const person = s(fd, "person");
  if (!amount || !person) return;
  const dir = s(fd, "direction") === "i_owe" ? "i_owe" : "they_owe";
  await sql`INSERT INTO debts (user_id, person, amount, direction, due_date) VALUES (${uid}, ${person}, ${amount}, ${dir}, ${opt(fd, "due_date")})`;
  done();
}
export async function closeDebt(fd: FormData) {
  const uid = await requireUser();
  await sql`UPDATE debts SET closed = true WHERE id = ${id(fd)} AND user_id = ${uid}`;
  done();
}

/* ---------- ＋ Tez qo'shish ---------- */
export async function quickAdd(fd: FormData) {
  const type = s(fd, "type");
  const text = s(fd, "text");
  if (!text && type !== "kundalik") redirect("/qoshish?type=" + type);
  const when = s(fd, "when");
  const day = when === "ertaga" ? addDays(todayStr(), 1) : s(fd, "day") || todayStr();
  fd.set("due_date", day);
  fd.set("day", day);
  switch (type) {
    case "eslatma":
      fd.set("text", text);
      await addReminder(fd);
      redirect("/eslatmalar");
    case "yozuv":
      fd.set("title", text);
      return saveNote(fd);
    case "xarajat":
      fd.set("note", text);
      await addTx(fd);
      redirect("/hamyon");
    case "odat":
      fd.set("name", text);
      await addHabit(fd);
      redirect("/osish");
    case "kundalik":
      redirect("/kundalik");
    default:
      fd.set("title", text);
      await addTask(fd);
      redirect("/vazifalar");
  }
}

export async function logout() {
  (await cookies()).delete(COOKIE);
  redirect("/");
}

/* ---------- Rus tili lug'ati ---------- */
export async function reviewWord(wordId: string | number, ok: boolean) {
  const uid = await requireUser();
  const { INTERVAL } = await import("@/lib/words");
  const [w] = await sql<{ box: number }>`SELECT box FROM words WHERE id = ${wordId} AND user_id = ${uid}`;
  if (!w) return;
  const box = ok ? Math.min(w.box + 1, INTERVAL.length - 1) : 0;
  const next = addDays(todayStr(), ok ? INTERVAL[box] : 0);
  await sql`UPDATE words SET box = ${box}, next_review = ${next}, correct = correct + ${ok ? 1 : 0}, wrong = wrong + ${ok ? 0 : 1} WHERE id = ${wordId} AND user_id = ${uid}`;
}
export async function addWord(fd: FormData) {
  const uid = await requireUser();
  const { parseWordLines, addWords } = await import("@/lib/rus");
  const pairs = parseWordLines(s(fd, "lines"));
  if (pairs.length) await addWords(uid, pairs);
  revalidatePath("/rus");
}
export async function passDaily(mistakes: number) {
  const uid = await requireUser();
  await sql`UPDATE rus_daily SET passed = true, passed_at = now(), mistakes = ${Math.max(0, Math.round(Number(mistakes) || 0))} WHERE user_id = ${uid} AND day = ${todayStr()}`;
  done();
}
export async function deleteWord(fd: FormData) {
  const uid = await requireUser();
  await sql`DELETE FROM words WHERE id = ${id(fd)} AND user_id = ${uid}`;
  revalidatePath("/rus");
}

/* ---------- Zikr ---------- */
/** Zikr sonini o'zgartiradi (delta): kunlik va soatlik hisobga birdan yoziladi */
export async function addZikrCount(zikrId: string, delta: number) {
  const uid = await requireUser();
  const d = Math.max(-100000, Math.min(100000, Math.round(Number(delta) || 0)));
  if (!d) return;
  const own = await sql`SELECT 1 FROM zikrs WHERE id = ${zikrId} AND user_id = ${uid}`;
  if (!own.length) return;
  await sql`INSERT INTO zikr_logs (zikr_id, day, count) VALUES (${zikrId}, ${todayStr()}, ${Math.max(0, d)})
    ON CONFLICT (zikr_id, day) DO UPDATE SET count = GREATEST(0, zikr_logs.count + ${d})`;
  await sql`INSERT INTO zikr_hour (zikr_id, hour, count) VALUES (${zikrId}, date_trunc('hour', now()), ${Math.max(0, d)})
    ON CONFLICT (zikr_id, hour) DO UPDATE SET count = GREATEST(0, zikr_hour.count + ${d})`;
}
export async function addZikr(fd: FormData) {
  const uid = await requireUser();
  const tr = s(fd, "tr");
  if (!tr) return;
  await sql`INSERT INTO zikrs (user_id, ar, tr, uz, target, position)
    SELECT ${uid}, ${opt(fd, "ar")}, ${tr}, ${opt(fd, "uz")}, ${num(fd, "target") || 33}, COALESCE(MAX(position), 0) + 1 FROM zikrs WHERE user_id = ${uid}`;
  revalidatePath("/zikr");
}
export async function updateZikrTarget(fd: FormData) {
  const uid = await requireUser();
  await sql`UPDATE zikrs SET target = ${num(fd, "target") || 33} WHERE id = ${id(fd)} AND user_id = ${uid}`;
  revalidatePath("/zikr");
}
export async function deleteZikr(fd: FormData) {
  const uid = await requireUser();
  await sql`DELETE FROM zikrs WHERE id = ${id(fd)} AND user_id = ${uid}`;
  revalidatePath("/zikr");
}
export async function saveZikrHourly(fd: FormData) {
  const uid = await requireUser();
  const from = /^\d{2}:\d{2}$/.test(s(fd, "from")) ? s(fd, "from") : "07:00";
  const to = /^\d{2}:\d{2}$/.test(s(fd, "to")) ? s(fd, "to") : "22:00";
  await sql`UPDATE users SET zikr_hourly = ${Math.min(10000, num(fd, "need"))}, zikr_from = ${from}, zikr_to = ${to} WHERE id = ${uid}`;
  revalidatePath("/zikr");
}

/* ---------- Sog'liq ---------- */
export async function saveHealth(fd: FormData) {
  const uid = await requireUser();
  const { saveWeight, saveSleep, saveHeight } = await import("@/lib/health");
  const f = (k: string) => Number(s(fd, k).replace(",", ".")) || 0;
  const day = s(fd, "day") || todayStr();
  if (f("kg")) await saveWeight(uid, f("kg"), day);
  if (f("sleep")) await saveSleep(uid, f("sleep"), day);
  if (f("cm")) await saveHeight(uid, f("cm"));
  revalidatePath("/soglik");
  revalidatePath("/");
}
export async function saveHealthSettings(fd: FormData) {
  const uid = await requireUser();
  const wd = Math.min(6, Math.max(0, num(fd, "weight_day")));
  const ask = /^\d{2}:\d{2}$/.test(s(fd, "sleep_ask")) ? s(fd, "sleep_ask") : "08:00";
  await sql`UPDATE users SET weight_day = ${wd}, sleep_ask = ${ask} WHERE id = ${uid}`;
  revalidatePath("/soglik");
}

/* ---------- Namoz ---------- */
export async function savePrayer(fd: FormData) {
  const uid = await requireUser();
  const { REGIONS } = await import("@/lib/prayer");
  const region = REGIONS.includes(s(fd, "region")) ? s(fd, "region") : "Toshkent";
  await sql`UPDATE users SET prayer_region = ${region}, prayer_on = ${s(fd, "on") === "on"} WHERE id = ${uid}`;
  revalidatePath("/zikr");
  revalidatePath("/");
}

/* ---------- Imtihon ---------- */
export async function answerQuestion(qid: string, ok: boolean) {
  const uid = await requireUser();
  const { INTERVAL } = await import("@/lib/words");
  const own = await sql`SELECT 1 FROM exam_questions q JOIN exam_subjects s ON s.id = q.subject_id WHERE q.id = ${qid} AND s.user_id = ${uid}`;
  if (!own.length) return;
  const [p] = await sql<{ box: number }>`SELECT box FROM exam_progress WHERE user_id = ${uid} AND question_id = ${qid}`;
  const box = ok ? Math.min((p?.box ?? 0) + 1, INTERVAL.length - 1) : 0;
  const next = addDays(todayStr(), ok ? INTERVAL[box] : 0);
  await sql`INSERT INTO exam_progress (user_id, question_id, box, next_review, correct, wrong) VALUES (${uid}, ${qid}, ${box}, ${next}, ${ok ? 1 : 0}, ${ok ? 0 : 1})
    ON CONFLICT (user_id, question_id) DO UPDATE SET box = EXCLUDED.box, next_review = EXCLUDED.next_review, correct = exam_progress.correct + EXCLUDED.correct, wrong = exam_progress.wrong + EXCLUDED.wrong`;
}
export async function addSubject(fd: FormData) {
  const uid = await requireUser();
  const name = s(fd, "name");
  if (!name) return;
  await sql`INSERT INTO exam_subjects (user_id, name, exam_date) VALUES (${uid}, ${name}, ${opt(fd, "exam_date")})`;
  revalidatePath("/imtihon");
}
export async function setExamDate(fd: FormData) {
  const uid = await requireUser();
  await sql`UPDATE exam_subjects SET exam_date = ${opt(fd, "exam_date")} WHERE id = ${id(fd)} AND user_id = ${uid}`;
  revalidatePath("/imtihon", "layout");
}
export async function addQuestion(fd: FormData) {
  const uid = await requireUser();
  const sid = Number(s(fd, "subject_id"));
  const q = s(fd, "q");
  const opts = ["o0", "o1", "o2", "o3"].map((k) => s(fd, k)).filter(Boolean);
  if (!q || opts.length < 2) return;
  const c = Number(s(fd, "correct"));
  await sql`INSERT INTO exam_questions (subject_id, q, options, correct, uncertain, position)
    SELECT ${sid}, ${q}, ${opts}, ${Number.isInteger(c) && c < opts.length ? c : -1}, ${s(fd, "uncertain") === "on"}, COALESCE(MAX(position), 0) + 1
    FROM exam_questions WHERE subject_id = ${sid} AND EXISTS (SELECT 1 FROM exam_subjects WHERE id = ${sid} AND user_id = ${uid})
    HAVING EXISTS (SELECT 1 FROM exam_subjects WHERE id = ${sid} AND user_id = ${uid})`;
  revalidatePath(`/imtihon/${sid}`);
}
export async function setCorrect(fd: FormData) {
  const uid = await requireUser();
  const c = Number(s(fd, "correct"));
  await sql`UPDATE exam_questions SET correct = ${c}, uncertain = ${s(fd, "uncertain") === "on"} WHERE id = ${id(fd)} AND subject_id IN (SELECT id FROM exam_subjects WHERE user_id = ${uid})`;
  revalidatePath("/imtihon", "layout");
}
export async function deleteQuestion(fd: FormData) {
  const uid = await requireUser();
  await sql`DELETE FROM exam_questions WHERE id = ${id(fd)} AND subject_id IN (SELECT id FROM exam_subjects WHERE user_id = ${uid})`;
  revalidatePath("/imtihon", "layout");
}

/* ---------- Kitoblar ---------- */
export async function addBook(fd: FormData) {
  const uid = await requireUser();
  const title = s(fd, "title");
  if (!title) return;
  const total = num(fd, "total_pages") || null;
  await sql`INSERT INTO books (user_id, title, author, total_pages, status) VALUES (${uid}, ${title}, ${opt(fd, "author")}, ${total}, ${s(fd, "status") === "plan" ? "plan" : "reading"})`;
  revalidatePath("/", "layout");
}
export async function updateBookPage(fd: FormData) {
  const uid = await requireUser();
  const { setPage } = await import("@/lib/books");
  const [b] = await sql<{ current_page: number }>`SELECT current_page FROM books WHERE id = ${id(fd)} AND user_id = ${uid}`;
  if (!b) return;
  const add = num(fd, "add");
  const page = s(fd, "page") ? num(fd, "page") : b.current_page + add;
  await setPage(uid, id(fd), page);
  revalidatePath("/", "layout");
}
export async function editBook(fd: FormData) {
  const uid = await requireUser();
  const title = s(fd, "title");
  await sql`UPDATE books SET title = COALESCE(NULLIF(${title}, ''), title), author = ${opt(fd, "author")}, total_pages = ${num(fd, "total_pages") || null} WHERE id = ${id(fd)} AND user_id = ${uid}`;
  revalidatePath("/", "layout");
}
export async function setBookStatus(fd: FormData) {
  const uid = await requireUser();
  const st = s(fd, "status");
  if (!["reading", "plan", "done", "paused"].includes(st)) return;
  await sql`UPDATE books SET status = ${st}, finished = CASE WHEN ${st} = 'done' THEN COALESCE(finished, ${todayStr()}::date) ELSE NULL END,
    current_page = CASE WHEN ${st} = 'done' AND total_pages IS NOT NULL THEN total_pages ELSE current_page END,
    started = CASE WHEN ${st} = 'reading' AND status = 'plan' THEN ${todayStr()}::date ELSE started END
    WHERE id = ${id(fd)} AND user_id = ${uid}`;
  revalidatePath("/", "layout");
}
export async function deleteBook(fd: FormData) {
  const uid = await requireUser();
  await sql`DELETE FROM books WHERE id = ${id(fd)} AND user_id = ${uid}`;
  revalidatePath("/", "layout");
}

/* ---------- Ehson ---------- */
export async function addEhsonAction(fd: FormData) {
  const uid = await requireUser();
  const { addEhson } = await import("@/lib/ehson");
  await addEhson(uid, num(fd, "amount"), opt(fd, "note"), opt(fd, "day") ?? todayStr());
  revalidatePath("/", "layout");
}
export async function deleteEhson(fd: FormData) {
  const uid = await requireUser();
  await sql`DELETE FROM ehson WHERE id = ${id(fd)} AND user_id = ${uid}`;
  revalidatePath("/", "layout");
}

/* ---------- Muhim sanalar ---------- */
export async function addDate(fd: FormData) {
  const uid = await requireUser();
  const title = s(fd, "title"), day = s(fd, "day");
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  await sql`INSERT INTO important_dates (user_id, title, day, yearly, emoji) VALUES (${uid}, ${title}, ${day}, ${s(fd, "yearly") === "on"}, ${s(fd, "emoji") || "📌"})`;
  revalidatePath("/", "layout");
}
export async function deleteDate(fd: FormData) {
  const uid = await requireUser();
  await sql`DELETE FROM important_dates WHERE id = ${id(fd)} AND user_id = ${uid}`;
  revalidatePath("/", "layout");
}
export async function toggleDateRemind(fd: FormData) {
  const uid = await requireUser();
  await sql`UPDATE important_dates SET remind = NOT remind WHERE id = ${id(fd)} AND user_id = ${uid}`;
  revalidatePath("/", "layout");
}

/* ---------- Yandex Pro ---------- */
export async function addYxIncome(fd: FormData) {
  const uid = await requireUser();
  const { addYx } = await import("@/lib/yandex");
  const { parseAmount } = await import("@/lib/money");
  const amount = parseAmount(s(fd, "amount")) ?? 0;
  if (amount <= 0) return;
  const n = (k: string) => (s(fd, k) ? Number(s(fd, k).replace(",", ".")) || null : null);
  await addYx(uid, { kind: "in", amount, orders: n("orders"), hours: n("hours"), km: n("km") }, opt(fd, "day") ?? todayStr());
  revalidatePath("/", "layout");
}
export async function addYxExpense(fd: FormData) {
  const uid = await requireUser();
  const { addYx } = await import("@/lib/yandex");
  const { parseAmount } = await import("@/lib/money");
  const amount = parseAmount(s(fd, "amount")) ?? 0;
  if (amount <= 0) return;
  await addYx(uid, { kind: "out", amount, cat: s(fd, "cat") || "Boshqa", note: opt(fd, "note") }, opt(fd, "day") ?? todayStr());
  revalidatePath("/", "layout");
}
export async function deleteYxAction(fd: FormData) {
  const uid = await requireUser();
  const { deleteYx } = await import("@/lib/yandex");
  await deleteYx(uid, s(fd, "id"));
  revalidatePath("/", "layout");
}
