import Link from "next/link";
import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { addDays, greeting, hm, niceDate, relTime, som, todayStr } from "@/lib/time";
import { streak } from "@/lib/queries";
import { Header, CheckBtn, Chip } from "@/components/ui";
import Icon, { Face, MOODS } from "@/components/Icon";
import { prayerTimes, nextPrayer } from "@/lib/prayer";
import { toggleTask, toggleHabit, setMood, moveYesterday, addEhsonAction } from "../actions";
import { forecast, listBooks } from "@/lib/books";
import { leftText, listDates } from "@/lib/dates";
import { quoteOfDay } from "@/lib/quotes";
import { yxStats } from "@/lib/yandex";
import ThemeToggle from "@/components/ThemeToggle";
import { cookies } from "next/headers";

type Task = { id: number; title: string; bolim: string | null; due_time: string | null; done: boolean };

export default async function Bugun() {
  const uid = await getUserId();
  if (!uid) return null;
  const t = todayStr();
  const [rus] = await sql<{ n: number; passed: boolean | null }>`SELECT COUNT(*) FILTER (WHERE introduced IS NOT NULL AND next_review <= ${t})::int AS n, (SELECT passed FROM rus_daily WHERE user_id = ${uid} AND day = ${t}) AS passed FROM words WHERE user_id = ${uid}`;
  const [zk] = await sql<{ today: number; hour: number; need: number }>`SELECT
    COALESCE((SELECT SUM(l.count) FROM zikr_logs l JOIN zikrs z ON z.id = l.zikr_id WHERE z.user_id = ${uid} AND l.day = ${t}),0)::int AS today,
    COALESCE((SELECT SUM(h.count) FROM zikr_hour h JOIN zikrs z ON z.id = h.zikr_id WHERE z.user_id = ${uid} AND h.hour = date_trunc('hour', now())),0)::int AS hour,
    (SELECT zikr_hourly FROM users WHERE id = ${uid}) AS need`;
  const [hl] = await sql<{ kg: string | null; sleep: string | null; region: string; pon: boolean }>`SELECT (SELECT kg FROM weights WHERE user_id = ${uid} ORDER BY day DESC LIMIT 1) AS kg, (SELECT hours FROM sleeps WHERE user_id = ${uid} ORDER BY day DESC LIMIT 1) AS sleep, prayer_region AS region, prayer_on AS pon FROM users WHERE id = ${uid}`;
  const [ex] = await sql<{ done: boolean }>`SELECT EXISTS (SELECT 1 FROM ehson WHERE user_id = ${uid} AND day = ${t}) AS done`;
  const qt = quoteOfDay(t);
  const [yxT, yxM] = await Promise.all([yxStats(uid, t, addDays(t, 1)), yxStats(uid, t.slice(0, 8) + "01", addDays(t, 1))]);
  const themeMode = (await cookies()).get("baxti_theme")?.value ?? "auto";
  const nextDates = (await listDates(uid, t)).filter((d) => d.left >= 0).slice(0, 2);
  const book = (await listBooks(uid)).find((b) => b.status === "reading");
  const bf = book ? forecast(book, t) : null;
  const [ims] = await sql<{ n: number }>`SELECT COUNT(*)::int AS n FROM exam_subjects WHERE user_id = ${uid}`;
  const ptimes = hl?.pon ? await prayerTimes(hl.region, t).catch(() => null) : null;
  const np = ptimes ? nextPrayer(ptimes, hm(new Date())) : null;
  const [tasks, habits, logs, rem, journal, overdue] = await Promise.all([
    sql<Task>`SELECT id, title, bolim, to_char(due_time, 'HH24:MI') AS due_time, done FROM tasks WHERE user_id = ${uid} AND due_date = ${t} ORDER BY done, due_time NULLS LAST, id`,
    sql<{ id: number; name: string; icon: string }>`SELECT id, name, icon FROM habits WHERE user_id = ${uid} AND NOT archived ORDER BY id`,
    sql<{ habit_id: number; day: string }>`SELECT habit_id, to_char(day, 'YYYY-MM-DD') AS day FROM habit_logs WHERE habit_id IN (SELECT id FROM habits WHERE user_id = ${uid}) AND day > ${addDays(t, -400)}`,
    sql<{ id: number; text: string; remind_at: string; repeat: string }>`SELECT id, text, remind_at, repeat FROM reminders WHERE user_id = ${uid} AND active ORDER BY remind_at LIMIT 1`,
    sql<{ mood: number | null }>`SELECT mood FROM journal WHERE user_id = ${uid} AND day = ${t}`,
    sql<{ n: number }>`SELECT COUNT(*)::int AS n FROM tasks WHERE user_id = ${uid} AND NOT done AND due_date < ${t}`,
  ]);
  const doneN = tasks.filter((x) => x.done).length;
  const byHabit = new Map<number, Set<string>>();
  logs.forEach((l) => (byHabit.get(l.habit_id) ?? byHabit.set(l.habit_id, new Set()).get(l.habit_id)!).add(l.day));
  const habitDone = habits.filter((h) => byHabit.get(h.id)?.has(t)).length;
  const best = Math.max(0, ...habits.map((h) => streak(byHabit.get(h.id) ?? new Set(), t, addDays)));
  const mood = journal[0]?.mood ?? 0;
  const next = rem[0];
  const open = tasks.filter((x) => !x.done);
  const show = [...open.slice(0, 4), ...tasks.filter((x) => x.done).slice(0, Math.max(0, 3 - open.length))];

  return (
    <main className="wrap">
      <Header title={greeting()} sub={niceDate(t)} right={<div className="row" style={{ gap: 8 }}><ThemeToggle mode={themeMode} /><Link href="/yozuvlar" aria-label="Yozuvlar va qidiruv" className="iconbtn glass"><Icon name="search" size={19} sw={2.2} /></Link></div>} />

      <section className="glass card" style={{ padding: "14px 16px", borderRadius: 20 }}>
        <div className="sub" style={{ marginBottom: 4 }}>✨ Kun iqtibosi</div>
        <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.45 }}>“{qt.t}”</div>
        {qt.a && <div className="small mu" style={{ marginTop: 4 }}>— {qt.a}</div>}
      </section>

      <div className="grid2">
        <Link href="/vazifalar" className="glass card">
          <div className="sub">Vazifalar</div>
          <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>
            {doneN}<span style={{ fontSize: 18, opacity: 0.7 }}>/{tasks.length}</span>
          </div>
          <div className="bar" style={{ marginTop: 10 }}><i style={{ width: `${tasks.length ? (doneN / tasks.length) * 100 : 0}%` }} /></div>
        </Link>
        <Link href="/osish" className="glass card">
          <div className="sub">Odatlar</div>
          <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>
            {habitDone}<span style={{ fontSize: 18, opacity: 0.7 }}>/{habits.length}</span>
          </div>
          <div className="row" style={{ gap: 5, marginTop: 8, fontSize: 13, fontWeight: 700, color: "#FED7AA" }}>
            <Icon name="flame" size={16} sw={2.2} />{best} kunlik seriya
          </div>
        </Link>
      </div>

      {habits.length > 0 ? (
        <section>
          <div className="between" style={{ marginBottom: 10 }}>
            <h2 className="h2">Bugungi odatlar</h2>
            <Link href="/osish" className="sub">Barchasi</Link>
          </div>
          <div className="chips" style={{ gap: 14 }}>
            {habits.map((h) => {
              const on = byHabit.get(h.id)?.has(t);
              return (
                <form key={h.id} action={toggleHabit}>
                  <input type="hidden" name="id" value={h.id} />
                  <button type="submit" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, minWidth: 58 }}>
                    <span className={on ? "" : "glass"} style={{ width: 54, height: 54, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: on ? "#fff" : undefined, color: on ? "#9D174D" : "#fff" }}>
                      <Icon name={h.icon} size={22} sw={2.2} />
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 600, maxWidth: 70, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.name}</span>
                  </button>
                </form>
              );
            })}
          </div>
        </section>
      ) : (
        <Link href="/osish" className="glass card row"><Icon name="flame" /><span style={{ fontWeight: 700 }}>Birinchi odatingizni qoʻshing →</span></Link>
      )}

      {next && (
        <Link href="/eslatmalar" className="glass card row" style={{ padding: "12px 14px", borderRadius: 20 }}>
          <span style={{ width: 40, height: 40, borderRadius: 13, background: "#FED7AA", color: "#9A3412", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Icon name="bell" size={20} sw={2.2} /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{next.text}</div>
            <div className="small mu">Keyingi eslatma · {relTime(next.remind_at)}</div>
          </div>
          <span style={{ fontSize: 20, fontWeight: 800 }}>{hm(next.remind_at)}</span>
        </Link>
      )}

      <div className="grid2">
        <Link href="/soglik" className="glass card" style={{ padding: 14 }}>
          <div className="sub">Sogʻliq</div>
          <div style={{ fontSize: 15, fontWeight: 800, marginTop: 4 }}>{hl?.kg ? `${Number(hl.kg)} kg` : "Vazn —"}</div>
          <div className="small mu">{hl?.sleep ? `Uyqu: ${Number(hl.sleep)} soat` : "Uyqu kiritilmagan"}</div>
        </Link>
        <Link href="/zikr" className="glass card" style={{ padding: 14 }}>
          <div className="sub">🕌 Keyingi namoz</div>
          <div style={{ fontSize: 15, fontWeight: 800, marginTop: 4 }}>{np ? `${np.name} ${np.time}` : ptimes ? `Bomdod ${ptimes.bomdod}` : "—"}</div>
          <div className="small mu">{hl?.region ?? "Toshkent"}</div>
        </Link>
      </div>

      <Link href="/zikr" className="glass card row" style={{ padding: "12px 14px", borderRadius: 20 }}>
        <span style={{ width: 40, height: 40, borderRadius: 13, background: "#fff", color: "#7E22CE", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Icon name="moon" size={20} sw={2.2} /></span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 15, fontWeight: 700 }}>Zikr</div>
          <div className="small mu">Shu soat: {zk.hour}/{zk.need} · bugun jami {zk.today}</div>
        </div>
        <span style={{ fontWeight: 800 }}>→</span>
      </Link>

      <Link href="/rus" className="glass card row" style={{ padding: "12px 14px", borderRadius: 20 }}>
        <span style={{ width: 40, height: 40, borderRadius: 13, background: "#fff", color: "#7E22CE", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Icon name="lang" size={20} sw={2.2} /></span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 15, fontWeight: 700 }}>Rus tili</div>
          <div className="small mu">{rus.passed ? "Bugungi 10 soʻz ✓" : "Bugungi 10 soʻz"}{rus.n > 0 ? ` · ${rus.n} ta takrorlash` : " · soʻz oʻyinlari"}</div>
        </div>
        <span style={{ fontWeight: 800 }}>→</span>
      </Link>

      <div className={ex.done ? "glass card row" : "white row"} style={{ padding: "12px 14px", borderRadius: 20, gap: 12 }}>
        <Link href="/ehson" className="row" style={{ flex: 1, gap: 12 }}>
          <span style={{ fontSize: 26 }}>{ex.done ? "🤲" : "🕊️"}</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: ex.done ? undefined : "#4C1D95" }}>Ehson</div>
            <div className="small" style={{ fontWeight: 600, color: ex.done ? undefined : "var(--ink-mu)", opacity: ex.done ? 0.8 : 1 }}>{ex.done ? "Bugun qilindi ✓" : "Bugun hali qilinmadi"}</div>
          </div>
        </Link>
        {!ex.done && <form action={addEhsonAction}><button type="submit" className="pill" style={{ background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>Qildim</button></form>}
      </div>

      <Link href="/sanalar" className="glass card" style={{ padding: "12px 14px", borderRadius: 20 }}>
        <div className="between"><span className="sub">⏳ Muhim sanalar</span><span style={{ fontWeight: 800 }}>→</span></div>
        {nextDates.length === 0 ? <div className="small mu" style={{ marginTop: 4 }}>Tugʻilgan kun, imtihon, safar — sanalarni qoʻshing</div> : nextDates.map((d) => (
          <div key={d.id} className="row" style={{ gap: 10, marginTop: 6 }}>
            <span style={{ fontSize: 20 }}>{d.emoji}</span>
            <span style={{ flex: 1, fontWeight: 700, fontSize: 15 }}>{d.title}</span>
            <span style={{ fontWeight: 800, color: d.left <= 7 ? "#FDE68A" : undefined }}>{leftText(d.left)}</span>
          </div>
        ))}
      </Link>

      <Link href="/yandex" className="glass card row" style={{ padding: "12px 14px", borderRadius: 20, gap: 12 }}>
        <span style={{ fontSize: 24 }}>🚕</span>
        <span style={{ flex: 1 }}>
          <span className="sub" style={{ display: "block" }}>Yandex Pro</span>
          <span style={{ fontWeight: 800 }}>Bugun {som(yxT.income)}</span>
        </span>
        <span style={{ textAlign: "right" }}><span className="small mu" style={{ display: "block" }}>Shu oy sof</span><b>{som(yxM.net)}</b></span>
      </Link>

      <div className="grid2">
        <Link href="/kitoblar" className="glass card" style={{ padding: 14 }}>
          <div className="sub">📖 Kitob</div>
          <div style={{ fontSize: 15, fontWeight: 800, marginTop: 4, lineHeight: 1.25 }}>{book ? book.title : "Kitob qoʻshish"}</div>
          <div className="small mu">{book ? (bf?.pct != null ? `${bf.pct}%${bf.eta ? ` · ~${bf.days} kunda tugaydi` : ""}` : `${book.current_page}-bet`) : "Oʻqiyotganlaringiz"}</div>
        </Link>
        <Link href="/imtihon" className="glass card" style={{ padding: 14 }}>
          <div className="sub">🎓 Imtihon</div>
          <div style={{ fontSize: 15, fontWeight: 800, marginTop: 4 }}>{ims.n ? `${ims.n} ta fan` : "Fan qoʻshish"}</div>
          <div className="small mu">Test mashqi</div>
        </Link>
      </div>

      <section className="glass card" style={{ padding: "6px 16px 8px" }}>
        {overdue[0]?.n > 0 && (
          <form action={moveYesterday} style={{ padding: "10px 0 4px" }}>
            <button type="submit" className="sub" style={{ color: "#FED7AA" }}>↪ Oldingi kunlardan {overdue[0].n} ta bajarilmagan vazifani bugunga oʻtkazish</button>
          </form>
        )}
        {show.length === 0 && <div className="empty">Bugunga vazifa yoʻq. Pastdagi ＋ tugmasi bilan qoʻshing.</div>}
        {show.map((x) => (
          <div key={x.id} className="item" style={{ alignItems: "center" }}>
            <form action={toggleTask}><input type="hidden" name="id" value={x.id} /><CheckBtn on={x.done} label="Bajarildi" /></form>
            <span className={x.done ? "done-txt" : ""} style={{ flex: 1, fontSize: 15, fontWeight: 600 }}>{x.title}</span>
            {x.due_time ? <Chip>{x.due_time}</Chip> : x.bolim ? <Chip>{x.bolim}</Chip> : null}
          </div>
        ))}
        {tasks.length > show.length && <Link href="/vazifalar" className="sub" style={{ display: "block", padding: "10px 0 4px" }}>Yana {tasks.length - show.length} ta vazifa →</Link>}
      </section>

      <section className="glass card">
        <div className="between" style={{ marginBottom: 12 }}>
          <h2 className="h2">Bugun kayfiyat qanday?</h2>
          <Link href="/kundalik" className="sub">Kundalik</Link>
        </div>
        <div className="between">
          {[1, 2, 3, 4, 5].map((m) => (
            <form key={m} action={setMood}>
              <input type="hidden" name="mood" value={m} />
              <button type="submit" aria-label={MOODS[m - 1]} className={"mood" + (mood === m ? " on" : "")}><Face level={m} /></button>
            </form>
          ))}
        </div>
      </section>
    </main>
  );
}
