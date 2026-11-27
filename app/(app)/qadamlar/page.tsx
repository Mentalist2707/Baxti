import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { appUrl } from "@/lib/telegram";
import { stepsRange, stepsToken } from "@/lib/steps";
import { monthBounds } from "@/lib/health";
import { addDays, monthName, shortDate, todayStr, weekdayIndex, HAFTA_QISQA } from "@/lib/time";
import { Header } from "@/components/ui";
import { saveStepsAction, saveStepsSettings } from "../../actions";

const f = (n: number) => n.toLocaleString("ru-RU").replace(/ |,/g, " ");

export default async function Qadamlar() {
  const uid = await getUserId();
  if (!uid) return null;
  const t = todayStr();
  const [u] = await sql<{ steps_goal: number; steps_ask: string }>`SELECT steps_goal, steps_ask FROM users WHERE id = ${uid}`;
  const goal = u?.steps_goal ?? 8000;
  const rows = await sql<{ day: string; steps: number }>`SELECT to_char(day,'YYYY-MM-DD') AS day, steps FROM steps WHERE user_id = ${uid} AND day > ${addDays(t, -30)} ORDER BY day`;
  const map = new Map(rows.map((r) => [r.day, r.steps]));
  const today = map.get(t) ?? null;
  const days30 = Array.from({ length: 30 }, (_, i) => addDays(t, i - 29));
  const max = Math.max(goal, ...rows.map((r) => r.steps));
  const [c0, c1] = monthBounds(t, 0), [p0, p1] = monthBounds(t, 1);
  const cur = await stepsRange(uid, c0, c1), prev = await stepsRange(uid, p0, p1);
  const w = await stepsRange(uid, addDays(t, -6), addDays(t, 1));
  let streak = 0;
  for (let d = map.has(t) && map.get(t)! >= goal ? t : addDays(t, -1); (map.get(d) ?? 0) >= goal; d = addDays(d, -1)) streak++;
  const pct = today != null ? Math.min(100, Math.round((today / goal) * 100)) : 0;
  const link = `${appUrl()}/api/steps?u=${uid}&t=${stepsToken(uid)}&steps=`;
  const km = (n: number) => (n * 0.00075).toFixed(1);

  return (
    <main className="wrap">
      <Header title="Qadamlar" sub={`Kunlik maqsad: ${f(goal)} qadam`} back="/soglik" />

      <section className="glass card" style={{ textAlign: "center", padding: 22 }}>
        <div className="sub">Bugun</div>
        <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.1 }}>{today != null ? f(today) : "—"}</div>
        <div className="small mu">{today != null ? `≈ ${km(today)} km · maqsadning ${pct}%${today >= goal ? " 🎉" : ""}` : "Hali kiritilmadi"}</div>
        <div className="bar" style={{ height: 10, marginTop: 12 }}><i style={{ width: `${pct}%` }} /></div>
        <form action={saveStepsAction} className="row" style={{ gap: 8, marginTop: 14 }}>
          <input name="steps" inputMode="numeric" required placeholder="Bugungi qadamlar" className="field" style={{ flex: 1, height: 46 }} />
          <button type="submit" className="pill">Saqlash</button>
        </form>
        <p className="small mu" style={{ margin: "8px 0 0" }}>Botga ham yozing: <b>qadam 8500</b></p>
      </section>

      <div className="grid2">
        <div className="glass card"><div className="sub">7 kun oʻrtacha</div><div style={{ fontSize: 22, fontWeight: 800 }}>{w.avg != null ? f(w.avg) : "—"}</div><div className="small mu">{w.hit}/7 kun maqsadga yetdi</div></div>
        <div className="glass card"><div className="sub">Ketma-ket maqsad</div><div style={{ fontSize: 22, fontWeight: 800 }}>🔥 {streak} kun</div><div className="small mu">{cur.best ? `Oy rekordi: ${f(cur.best)}` : "Rekord hali yoʻq"}</div></div>
      </div>

      <section className="glass card">
        <div className="between" style={{ marginBottom: 10 }}><h2 className="h2">📊 30 kun</h2><span className="sub">chiziq — maqsad</span></div>
        <div style={{ position: "relative", height: 130, display: "flex", alignItems: "flex-end", gap: 3 }}>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: `${(goal / max) * 100}%`, borderTop: "1.5px dashed rgba(255,255,255,0.55)" }} />
          {days30.map((d) => {
            const v = map.get(d);
            return <div key={d} title={`${shortDate(d)}: ${v ?? 0}`} style={{ flex: 1, height: v ? `${Math.max(3, (v / max) * 100)}%` : 3, borderRadius: 4, background: v == null ? "rgba(255,255,255,0.15)" : v >= goal ? "#fff" : "rgba(255,255,255,0.55)", outline: d === t ? "1.5px solid #FDE68A" : undefined }} />;
          })}
        </div>
        <div className="between small mu" style={{ marginTop: 6 }}><span>{shortDate(days30[0])}</span><span>{HAFTA_QISQA[weekdayIndex(t)]}, bugun</span></div>
      </section>

      <section className="glass card">
        <h2 className="h2" style={{ marginBottom: 8 }}>📅 Oylik solishtirish</h2>
        <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr 1fr", gap: "8px 10px", fontSize: 14 }}>
          <span /><span className="sub" style={{ textAlign: "right" }}>{monthName(Number(p0.slice(5, 7)))}</span><span className="sub" style={{ textAlign: "right" }}>{monthName(Number(c0.slice(5, 7)))}</span>
          <span style={{ fontWeight: 600 }}>Kuniga oʻrtacha</span><span style={{ textAlign: "right" }}>{prev.avg != null ? f(prev.avg) : "—"}</span><span style={{ textAlign: "right", fontWeight: 800 }}>{cur.avg != null ? f(cur.avg) : "—"}</span>
          <span style={{ fontWeight: 600 }}>Jami</span><span style={{ textAlign: "right" }}>{f(prev.total)}</span><span style={{ textAlign: "right", fontWeight: 800 }}>{f(cur.total)}</span>
          <span style={{ fontWeight: 600 }}>Masofa</span><span style={{ textAlign: "right" }}>{km(prev.total)} km</span><span style={{ textAlign: "right", fontWeight: 800 }}>{km(cur.total)} km</span>
          <span style={{ fontWeight: 600 }}>Maqsadga yetgan kun</span><span style={{ textAlign: "right" }}>{prev.hit}</span><span style={{ textAlign: "right", fontWeight: 800 }}>{cur.hit}</span>
        </div>
      </section>

      <details className="glass" style={{ borderRadius: 22 }}>
        <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontSize: 16, fontWeight: 800 }}>⚙️ Sozlamalar</span><span className="sub">{f(goal)} · {u?.steps_ask}</span></summary>
        <form action={saveStepsSettings} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
          <label className="between" style={{ fontWeight: 600 }}>Kunlik maqsad<input name="steps_goal" inputMode="numeric" defaultValue={goal} className="field" style={{ width: 130 }} /></label>
          <label className="between" style={{ fontWeight: 600 }}>Bot soʻraydigan vaqt<input type="time" name="steps_ask" defaultValue={u?.steps_ask ?? "21:15"} className="field" style={{ width: 130 }} /></label>
          <button type="submit" className="pill" style={{ alignSelf: "flex-start" }}>Saqlash</button>
        </form>
      </details>

      <details className="glass" style={{ borderRadius: 22 }}>
        <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontSize: 16, fontWeight: 800 }}>🍎 iPhone: avtomatik yuborish</span></summary>
        <div style={{ padding: "0 16px 16px", fontSize: 14, lineHeight: 1.55 }}>
          <ol style={{ paddingLeft: 18, margin: 0 }}>
            <li><b>Shortcuts (Команды)</b> → <b>Automation</b> → <b>＋</b> → <b>Time of Day</b>: 22:00, Daily, <b>Run Immediately</b>.</li>
            <li><b>Find Health Samples</b>: Type <b>Steps</b>, Start Date <b>is today</b>.</li>
            <li><b>Calculate Statistics</b>: <b>Sum</b> of Health Samples.</li>
            <li><b>Get Contents of URL</b>: quyidagi manzil + oxiriga <b>Statistics</b> natijasini qoʻshing.</li>
          </ol>
          <div className="small mu" style={{ marginTop: 10 }}>Shaxsiy manzilingiz (hech kimga bermang):</div>
          <code style={{ display: "block", wordBreak: "break-all", background: "rgba(0,0,0,0.25)", borderRadius: 10, padding: "8px 10px", marginTop: 4, fontSize: 12 }}>{link}</code>
        </div>
      </details>
    </main>
  );
}
