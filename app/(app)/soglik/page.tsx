import Link from "next/link";
import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { addDays, monthName, shortDate, todayStr } from "@/lib/time";
import { bmi, bmiLabel, monthBounds, monthStats } from "@/lib/health";
import { Header } from "@/components/ui";
import { saveHealth, saveHealthSettings } from "../../actions";

const KUN = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];

export default async function Soglik() {
  const uid = await getUserId();
  if (!uid) return null;
  const t = todayStr();
  const [cur0, cur1] = monthBounds(t, 0);
  const [prev0, prev1] = monthBounds(t, 1);
  const [[u], weights, sleeps, curM, prevM] = await Promise.all([
    sql<{ height_cm: string | null; weight_day: number; sleep_ask: string }>`SELECT height_cm, weight_day, sleep_ask FROM users WHERE id = ${uid}`,
    sql<{ day: string; kg: string }>`SELECT to_char(day,'YYYY-MM-DD') AS day, kg FROM weights WHERE user_id = ${uid} ORDER BY day DESC LIMIT 26`,
    sql<{ day: string; hours: string }>`SELECT to_char(day,'YYYY-MM-DD') AS day, hours FROM sleeps WHERE user_id = ${uid} AND day > ${addDays(t, -30)} ORDER BY day`,
    monthStats(uid, cur0, cur1),
    monthStats(uid, prev0, prev1),
  ]);
  const cm = u?.height_cm ? Number(u.height_cm) : null;
  const lastKg = weights[0] ? Number(weights[0].kg) : null;
  const b = bmi(lastKg, cm);
  const wAsc = [...weights].reverse();
  const sMap = new Map(sleeps.map((s) => [s.day, Number(s.hours)]));
  const days30 = Array.from({ length: 30 }, (_, i) => addDays(t, i - 29));
  const lastSleep = sleeps.length ? Number(sleeps[sleeps.length - 1].hours) : null;
  const [, cm1] = cur0.split("-").map(Number);
  const [, pm1] = prev0.split("-").map(Number);

  // Vazn grafigi
  const W = 320, H = 110;
  const kgs = wAsc.map((w) => Number(w.kg));
  const lo = Math.min(...kgs) - 1, hi = Math.max(...kgs) + 1;
  const pts = wAsc.map((w, i) => [wAsc.length === 1 ? W / 2 : (i / (wAsc.length - 1)) * (W - 20) + 10, H - 10 - ((Number(w.kg) - lo) / (hi - lo || 1)) * (H - 20)]);

  const diff = (a: number | null, b: number | null, unit: string, goodUp = true) => {
    if (a == null || b == null) return "—";
    const d = Math.round((a - b) * 10) / 10;
    if (d === 0) return `0 ${unit}`;
    const good = goodUp ? d > 0 : d < 0;
    return <span style={{ color: good ? "#BBF7D0" : "#FED7AA" }}>{d > 0 ? "+" : ""}{d} {unit}</span>;
  };
  const curChange = curM.wFirst != null && curM.wLast != null ? Math.round((curM.wLast - curM.wFirst) * 10) / 10 : null;
  const prevChange = prevM.wFirst != null && prevM.wLast != null ? Math.round((prevM.wLast - prevM.wFirst) * 10) / 10 : null;

  return (
    <main className="wrap">
      <Header title="Sogʻliq" sub="Vazn · boʻy · uyqu · qadam" back="/" />

      <div className="grid2" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        <div className="glass card" style={{ padding: 14 }}><div className="sub">Vazn</div><div style={{ fontSize: 22, fontWeight: 800 }}>{lastKg ?? "—"}<span className="sub"> kg</span></div></div>
        <div className="glass card" style={{ padding: 14 }}><div className="sub">Boʻy</div><div style={{ fontSize: 22, fontWeight: 800 }}>{cm ?? "—"}<span className="sub"> sm</span></div></div>
        <div className="glass card" style={{ padding: 14 }}><div className="sub">Uyqu</div><div style={{ fontSize: 22, fontWeight: 800 }}>{lastSleep ?? "—"}<span className="sub"> soat</span></div></div>
      </div>
      <Link href="/qadamlar" className="glass card row" style={{ padding: "12px 16px", borderRadius: 20 }}><span style={{ fontSize: 22 }}>👟</span><span style={{ fontWeight: 700, flex: 1 }}>Qadamlar</span><span className="sub">grafik va hisobot →</span></Link>
      {b && <div className="glass card row" style={{ padding: "12px 16px" }}><span style={{ fontWeight: 700, flex: 1 }}>Tana massasi indeksi (TMI)</span><span style={{ fontWeight: 800 }}>{b}</span><span className="chip">{bmiLabel(b)}</span></div>}

      <details className="white" style={{ borderRadius: 24 }} open={!lastKg || !cm}>
        <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontSize: 17, fontWeight: 800 }}>＋ Kiritish</span></summary>
        <form action={saveHealth} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="grid2" style={{ gap: 8 }}>
            <input name="kg" inputMode="decimal" placeholder="Vazn, kg (72.5)" className="field" />
            <input name="sleep" inputMode="decimal" placeholder="Uyqu, soat (7)" className="field" />
          </div>
          <input name="cm" inputMode="decimal" placeholder={cm ? `Boʻy: ${cm} sm (oʻzgarsa yozing)` : "Boʻy, sm (178)"} className="field" />
          <input name="day" type="date" defaultValue={t} max={t} className="field" />
          <button type="submit" className="btn" style={{ background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>Saqlash</button>
          <p style={{ margin: 0, fontSize: 12, color: "var(--ink-mu)" }}>Botga ham yozsangiz boʻladi: <b>vazn 72.5</b> · <b>boʻy 178</b> · <b>uyqu 7</b></p>
        </form>
      </details>

      <section className="glass card">
        <h2 className="h2" style={{ marginBottom: 12 }}>📅 Oylik solishtirish</h2>
        <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr 1fr", gap: "10px 8px", fontSize: 14, alignItems: "center" }}>
          <span className="sub"></span><span className="sub" style={{ textAlign: "right" }}>{monthName(pm1)}</span><span className="sub" style={{ textAlign: "right" }}>{monthName(cm1)}</span>
          <span style={{ fontWeight: 600 }}>Oʻrtacha uyqu</span><span style={{ textAlign: "right" }}>{prevM.sleepAvg ?? "—"} soat</span><span style={{ textAlign: "right", fontWeight: 800 }}>{curM.sleepAvg ?? "—"} soat</span>
          <span style={{ fontWeight: 600 }}>6 soatdan kam tunlar</span><span style={{ textAlign: "right" }}>{prevM.short}</span><span style={{ textAlign: "right", fontWeight: 800 }}>{curM.short}</span>
          <span style={{ fontWeight: 600 }}>Oy oxiridagi vazn</span><span style={{ textAlign: "right" }}>{prevM.wLast ?? "—"} kg</span><span style={{ textAlign: "right", fontWeight: 800 }}>{curM.wLast ?? "—"} kg</span>
          <span style={{ fontWeight: 600 }}>Oy ichida oʻzgarish</span><span style={{ textAlign: "right" }}>{prevChange == null ? "—" : `${prevChange > 0 ? "+" : ""}${prevChange} kg`}</span><span style={{ textAlign: "right", fontWeight: 800 }}>{curChange == null ? "—" : `${curChange > 0 ? "+" : ""}${curChange} kg`}</span>
        </div>
        <div className="small mu" style={{ marginTop: 12 }}>Oldingi oyga nisbatan: uyqu {diff(curM.sleepAvg, prevM.sleepAvg, "soat")}, vazn {diff(curM.wLast, prevM.wLast, "kg", false)}</div>
      </section>

      <section className="glass card">
        <h2 className="h2" style={{ marginBottom: 10 }}>⚖️ Vazn</h2>
        {wAsc.length === 0 ? <div className="empty">Hali vazn kiritilmagan.</div> : (
          <>
            <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Vazn grafigi">
              <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill="#fff" />)}
            </svg>
            <div className="row" style={{ gap: 8, flexWrap: "wrap", marginTop: 6 }}>
              {weights.slice(0, 6).map((w) => <span key={w.day} className="chip">{shortDate(w.day)}: {Number(w.kg)} kg</span>)}
            </div>
          </>
        )}
      </section>

      <section className="glass card">
        <div className="between" style={{ marginBottom: 10 }}><h2 className="h2">😴 Uyqu — 30 kun</h2><span className="sub">7–9 soat tavsiya</span></div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 90, position: "relative" }}>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: `${(7 / 12) * 100}%`, borderTop: "1px dashed rgba(255,255,255,0.5)" }} />
          {days30.map((d) => {
            const h = sMap.get(d);
            return <div key={d} title={`${d}: ${h ?? "—"} soat`} style={{ flex: 1, height: `${h ? Math.min(100, (h / 12) * 100) : 3}%`, borderRadius: 3, background: h == null ? "rgba(255,255,255,0.15)" : h < 6 ? "#FED7AA" : "#fff" }} />;
          })}
        </div>
        <div className="between small mu" style={{ marginTop: 6 }}><span>{shortDate(days30[0])}</span><span>Bugun</span></div>
      </section>

      <details className="glass" style={{ borderRadius: 22 }}>
        <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontSize: 16, fontWeight: 800 }}>⏰ Eslatmalar</span><span className="sub">{KUN[u?.weight_day ?? 0]} · {u?.sleep_ask}</span></summary>
        <form action={saveHealthSettings} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          <label className="between" style={{ fontWeight: 600 }}>Vazn soʻraladigan kun
            <select name="weight_day" defaultValue={u?.weight_day ?? 0} className="field" style={{ width: 160 }}>{KUN.map((k, i) => <option key={k} value={i}>{k}</option>)}</select>
          </label>
          <label className="between" style={{ fontWeight: 600 }}>Uyqu soʻraladigan vaqt<input type="time" name="sleep_ask" defaultValue={u?.sleep_ask ?? "08:00"} className="field" style={{ width: 140 }} /></label>
          <p className="small mu" style={{ margin: 0 }}>Har kuni shu vaqtda bot “Kecha necha soat uxladingiz?” deb soʻraydi — tugmani bosish kifoya. Vazn kuni soat 08:00 da vazn soʻraladi. Har oyning 1-kuni oylik solishtirma keladi.</p>
          <button type="submit" className="btn">Saqlash</button>
        </form>
      </details>
    </main>
  );
}
