import Link from "next/link";
import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { EHSON_HOURS, ehsonStats } from "@/lib/ehson";
import { monthName, shortDate, som, todayStr } from "@/lib/time";
import { Header } from "@/components/ui";
import Icon from "@/components/Icon";
import { addEhsonAction, deleteEhson } from "../../actions";

const pad = (n: number) => String(n).padStart(2, "0");

export default async function Ehson({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const uid = await getUserId();
  if (!uid) return null;
  const t = todayStr();
  const { m } = await searchParams;
  const ym = /^\d{4}-\d{2}$/.test(m ?? "") ? m! : t.slice(0, 7);
  const y = Number(ym.slice(0, 4)), mo = Number(ym.slice(5, 7));
  const from = `${ym}-01`;
  const nx = mo === 12 ? `${y + 1}-01` : `${y}-${pad(mo + 1)}`;
  const pv = mo === 1 ? `${y - 1}-12` : `${y}-${pad(mo - 1)}`;
  const to = `${nx}-01`;
  const dim = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const isCur = ym === t.slice(0, 7);
  const passed = isCur ? Number(t.slice(8, 10)) : ym < t.slice(0, 7) ? dim : 0;

  const st = await ehsonStats(uid, from, to);
  const pm = await ehsonStats(uid, `${pv}-01`, from);
  const rows = await sql<{ id: string; day: string; amount: string; note: string | null }>`SELECT id::text, to_char(day,'YYYY-MM-DD') AS day, amount::text, note FROM ehson WHERE user_id = ${uid} AND day >= ${from} AND day < ${to} ORDER BY day DESC, id DESC`;
  const days = new Set(rows.map((r) => r.day));
  const todayDone = days.has(t);
  let streak = 0;
  {
    const all = await sql<{ day: string }>`SELECT DISTINCT to_char(day,'YYYY-MM-DD') AS day FROM ehson WHERE user_id = ${uid} AND day > (${t}::date - 400) ORDER BY day DESC`;
    const set = new Set(all.map((r) => r.day));
    const d = new Date(t + "T00:00:00Z");
    if (!set.has(t)) d.setUTCDate(d.getUTCDate() - 1);
    while (set.has(d.toISOString().slice(0, 10))) { streak++; d.setUTCDate(d.getUTCDate() - 1); }
  }
  const first = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 6) % 7;

  return (
    <main className="wrap">
      <Header title="Ehson" sub="Har kuni bitta ehson" back="/" />

      <section className={todayDone ? "glass card" : "white"} style={{ borderRadius: 24, padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="row" style={{ gap: 12 }}>
          <span style={{ fontSize: 34 }}>{todayDone ? "🤲" : "🕊️"}</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: todayDone ? undefined : "#4C1D95" }}>{todayDone ? "Bugun ehson qildingiz ✓" : "Bugun hali ehson qilinmadi"}</div>
            <div className="small" style={{ fontWeight: 600, color: todayDone ? undefined : "var(--ink-mu)", opacity: todayDone ? 0.8 : 1 }}>{todayDone ? "Alloh qabul qilsin. Bugun boshqa eslatilmaydi." : `Qilmaguningizcha har 6 soatda eslatiladi (${EHSON_HOURS.join(", ")})`}</div>
          </div>
          {streak > 0 && <div style={{ textAlign: "center" }}><div style={{ fontSize: 22, fontWeight: 800, color: todayDone ? undefined : "#DB2777" }}>🔥{streak}</div><div className="small" style={{ color: todayDone ? undefined : "var(--ink-mu)" }}>kun</div></div>}
        </div>
        <form action={addEhsonAction} className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <input name="amount" inputMode="numeric" placeholder="Summa (ixtiyoriy)" className="field" style={{ flex: "1 1 120px", height: 46 }} />
          <input name="note" placeholder="Kimga / nima (ixtiyoriy)" className="field" style={{ flex: "1 1 140px", height: 46 }} />
          <button type="submit" className="btn" style={{ flex: "1 1 100%", background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>🤲 Ehson qildim</button>
        </form>
      </section>

      <div className="between">
        <Link href={`/ehson?m=${pv}`} className="pill">←</Link>
        <b style={{ fontSize: 17 }}>{monthName(mo)} {y}</b>
        {isCur ? <span className="pill" style={{ opacity: 0.4 }}>→</span> : <Link href={`/ehson?m=${nx}`} className="pill">→</Link>}
      </div>

      <div className="grid2">
        <div className="glass card"><div className="sub">Ehson qilingan kunlar</div><div style={{ fontSize: 26, fontWeight: 800 }}>{st.days}<span style={{ fontSize: 15, opacity: 0.75 }}>/{passed || dim}</span></div><div className="small mu">{passed ? `${Math.round((st.days / passed) * 100)}%` : ""}{pm.days ? ` · oldingi oy ${pm.days} kun` : ""}</div></div>
        <div className="glass card"><div className="sub">Jami summa</div><div style={{ fontSize: 22, fontWeight: 800 }}>{som(st.total)}</div><div className="small mu">{st.times} marta{pm.total ? ` · oldingi oy ${som(pm.total)}` : ""}</div></div>
      </div>

      <section className="glass card">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, textAlign: "center" }}>
          {["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"].map((d) => <div key={d} className="small mu">{d}</div>)}
          {Array.from({ length: first }).map((_, i) => <div key={"e" + i} />)}
          {Array.from({ length: dim }).map((_, i) => {
            const d = `${ym}-${pad(i + 1)}`;
            const on = days.has(d), future = d > t;
            return <div key={d} style={{ aspectRatio: "1", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, background: on ? "#fff" : "rgba(255,255,255,0.12)", color: on ? "#7E22CE" : undefined, opacity: future ? 0.35 : 1, outline: d === t ? "2px solid #fff" : undefined }}>{on ? "✓" : i + 1}</div>;
          })}
        </div>
      </section>

      {rows.length > 0 && (
        <section className="glass card" style={{ padding: "6px 16px" }}>
          {rows.map((r) => (
            <div key={r.id} className="item" style={{ alignItems: "center" }}>
              <span style={{ flex: 1 }}><b>{Number(r.amount) ? som(Number(r.amount)) + " soʻm" : "Ehson"}</b>{r.note ? <span className="mu"> · {r.note}</span> : null}<span className="small mu" style={{ display: "block" }}>{shortDate(r.day)}</span></span>
              <form action={deleteEhson}><input type="hidden" name="id" value={r.id} /><button type="submit" aria-label="Oʻchirish" style={{ opacity: 0.45, padding: 6 }}><Icon name="trash" size={15} /></button></form>
            </div>
          ))}
        </section>
      )}
      <p className="small mu" style={{ textAlign: "center" }}>Botga yozsangiz ham boʻladi: <b>ehson 10000</b> yoki <b>ehson qildim</b></p>
    </main>
  );
}
