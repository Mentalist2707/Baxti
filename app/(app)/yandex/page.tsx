import Link from "next/link";
import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { YX_CATS, yxStats } from "@/lib/yandex";
import { addDays, monthName, shortDate, som, todayStr, weekdayIndex } from "@/lib/time";
import { Header } from "@/components/ui";
import Icon from "@/components/Icon";
import { addYxExpense, addYxIncome, deleteYxAction } from "../../actions";

const pad = (n: number) => String(n).padStart(2, "0");
const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : null);

export default async function Yandex({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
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
  const isCur = ym === t.slice(0, 7);
  const dim = new Date(Date.UTC(y, mo, 0)).getUTCDate();

  const wkStart = addDays(t, -weekdayIndex(t));
  const [today, week, cur, prev] = await Promise.all([
    yxStats(uid, t, addDays(t, 1)), yxStats(uid, wkStart, addDays(wkStart, 7)), yxStats(uid, from, to), yxStats(uid, `${pv}-01`, from),
  ]);
  const days = await sql<{ day: string; income: string; exp: string; orders: number; hours: string }>`SELECT to_char(day,'YYYY-MM-DD') AS day,
    COALESCE(SUM(amount) FILTER (WHERE kind='in'),0)::text AS income, COALESCE(SUM(amount) FILTER (WHERE kind='out'),0)::text AS exp,
    COALESCE(SUM(orders),0)::int AS orders, COALESCE(SUM(hours),0)::text AS hours
    FROM yx_entries WHERE user_id = ${uid} AND day >= ${from} AND day < ${to} GROUP BY day ORDER BY day DESC`;
  const cats = await sql<{ cat: string; total: string }>`SELECT COALESCE(cat,'Boshqa') AS cat, SUM(amount)::text AS total FROM yx_entries WHERE user_id = ${uid} AND kind='out' AND day >= ${from} AND day < ${to} GROUP BY 1 ORDER BY 2::bigint DESC`;
  const pcats = new Map((await sql<{ cat: string; total: string }>`SELECT COALESCE(cat,'Boshqa') AS cat, SUM(amount)::text AS total FROM yx_entries WHERE user_id = ${uid} AND kind='out' AND day >= ${`${pv}-01`} AND day < ${from} GROUP BY 1`).map((r) => [r.cat, Number(r.total)]));
  const entries = await sql<{ id: string; day: string; kind: string; amount: string; cat: string | null; orders: number | null; hours: string | null; km: number | null; note: string | null }>`SELECT id::text, to_char(day,'YYYY-MM-DD') AS day, kind, amount::text, cat, orders, hours::text, km, note FROM yx_entries WHERE user_id = ${uid} AND day >= ${from} AND day < ${to} ORDER BY day DESC, id DESC LIMIT 60`;
  const dmap = new Map(days.map((d) => [d.day, Number(d.income)]));
  const maxDay = Math.max(1, ...days.map((d) => Number(d.income)));
  const best = days.reduce<{ day: string; v: number } | null>((b, d) => (Number(d.income) > (b?.v ?? 0) ? { day: d.day, v: Number(d.income) } : b), null);
  const perHour = cur.hours ? Math.round(cur.income / cur.hours) : null;
  const perOrder = cur.orders ? Math.round(cur.income / cur.orders) : null;
  const avgDay = cur.days ? Math.round(cur.income / cur.days) : null;
  const passed = isCur ? Number(t.slice(8, 10)) : dim;
  const forecast = isCur && cur.days ? Math.round((cur.net / passed) * dim) : null;
  const ch = pct(cur.net, prev.net);

  return (
    <main className="wrap">
      <Header title="Yandex Pro" sub="Taksi daromadi va xarajatlari" back="/hamyon" />

      <section className="white" style={{ borderRadius: 24, padding: 18 }}>
        <div className="between"><span style={{ fontWeight: 700, color: "var(--ink-mu)" }}>Bugun</span><span style={{ fontSize: 22 }}>🚕</span></div>
        <div style={{ fontSize: 32, fontWeight: 800, color: "#4C1D95", lineHeight: 1.15 }}>{som(today.income)} <span style={{ fontSize: 16 }}>soʻm</span></div>
        <div className="small" style={{ fontWeight: 600, color: "var(--ink-mu)" }}>
          {today.exp ? `Xarajat ${som(today.exp)} · sof ${som(today.net)}` : "Xarajat yoʻq"}{today.orders ? ` · ${today.orders} buyurtma` : ""}{today.hours ? ` · ${today.hours} soat` : ""}
        </div>
        <form action={addYxIncome} style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
          <input name="amount" inputMode="numeric" required placeholder="Daromad (masalan 350000)" className="field" />
          <div className="row" style={{ gap: 6 }}>
            <input name="orders" inputMode="numeric" placeholder="Buyurtma" className="field" style={{ flex: 1, minWidth: 0 }} />
            <input name="hours" inputMode="decimal" placeholder="Soat" className="field" style={{ flex: 1, minWidth: 0 }} />
            <input name="km" inputMode="numeric" placeholder="Km" className="field" style={{ flex: 1, minWidth: 0 }} />
          </div>
          <div className="row" style={{ gap: 6 }}>
            <input type="date" name="day" defaultValue={t} className="field" style={{ flex: 1, minWidth: 0 }} />
            <button type="submit" className="btn" style={{ flex: 1, background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>＋ Daromad</button>
          </div>
        </form>
      </section>

      <details className="glass" style={{ borderRadius: 22 }}>
        <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontSize: 16, fontWeight: 800 }}>⛽ Xarajat qoʻshish</span><span className="sub">gaz, komissiya, taʼmir…</span></summary>
        <form action={addYxExpense} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="chips" style={{ flexWrap: "wrap" }}>
            {YX_CATS.map((c, i) => (
              <label key={c} style={{ cursor: "pointer" }}><input type="radio" name="cat" value={c} defaultChecked={i === 0} className="emo" style={{ display: "none" }} /><span className="pill emo-b">{c}</span></label>
            ))}
          </div>
          <div className="row" style={{ gap: 6 }}>
            <input name="amount" inputMode="numeric" required placeholder="Summa" className="field" style={{ flex: 1, minWidth: 0 }} />
            <input type="date" name="day" defaultValue={t} className="field" style={{ flex: 1, minWidth: 0 }} />
          </div>
          <input name="note" placeholder="Izoh (ixtiyoriy)" className="field" />
          <button type="submit" className="pill" style={{ alignSelf: "flex-start" }}>Saqlash</button>
        </form>
      </details>
      <style>{`.emo:checked + .emo-b{background:#fff;color:#7E22CE;border-color:#fff;font-weight:700}`}</style>

      <div className="grid2">
        <div className="glass card"><div className="sub">Shu hafta</div><div style={{ fontSize: 20, fontWeight: 800 }}>{som(week.income)}</div><div className="small mu">sof {som(week.net)} · {week.days} kun</div></div>
        <div className="glass card"><div className="sub">1 soatga</div><div style={{ fontSize: 20, fontWeight: 800 }}>{perHour ? som(perHour) : "—"}</div><div className="small mu">{perOrder ? `1 buyurtma ≈ ${som(perOrder)}` : "soat/buyurtma kiriting"}</div></div>
      </div>

      <div className="between">
        <Link href={`/yandex?m=${pv}`} className="pill">←</Link>
        <b style={{ fontSize: 17 }}>{monthName(mo)} {y}</b>
        {isCur ? <span className="pill" style={{ opacity: 0.4 }}>→</span> : <Link href={`/yandex?m=${nx}`} className="pill">→</Link>}
      </div>

      <section className="glass card">
        <div className="between"><span className="sub">Oylik sof foyda</span>{ch != null && <span className="chip" style={{ background: ch >= 0 ? "#BBF7D0" : "#FECACA", color: ch >= 0 ? "#065F46" : "#991B1B" }}>{ch >= 0 ? "▲" : "▼"} {Math.abs(ch)}%</span>}</div>
        <div style={{ fontSize: 30, fontWeight: 800 }}>{som(cur.net)} <span style={{ fontSize: 15, opacity: 0.8 }}>soʻm</span></div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginTop: 10, fontSize: 13 }}>
          <div><div className="mu">Daromad</div><b>{som(cur.income)}</b></div>
          <div><div className="mu">Xarajat</div><b>{som(cur.exp)}</b></div>
          <div><div className="mu">Ish kunlari</div><b>{cur.days}</b></div>
          <div><div className="mu">Kunlik oʻrtacha</div><b>{avgDay ? som(avgDay) : "—"}</b></div>
          <div><div className="mu">Buyurtmalar</div><b>{cur.orders || "—"}</b></div>
          <div><div className="mu">Soat</div><b>{cur.hours || "—"}</b></div>
        </div>
        {forecast != null && <div className="small mu" style={{ marginTop: 8 }}>📈 Shu tempda oy oxirigacha taxminan <b style={{ color: "#fff" }}>{som(forecast)} soʻm</b> sof foyda</div>}
        {best && <div className="small mu" style={{ marginTop: 4 }}>🏆 Eng yaxshi kun: {shortDate(best.day)} — {som(best.v)}</div>}
      </section>

      <section className="glass card">
        <h2 className="h2" style={{ marginBottom: 10 }}>📊 Kunlik daromad</h2>
        <div style={{ height: 110, display: "flex", alignItems: "flex-end", gap: 2 }}>
          {Array.from({ length: dim }, (_, i) => {
            const d = `${ym}-${pad(i + 1)}`, v = dmap.get(d) ?? 0;
            return <div key={d} title={`${shortDate(d)}: ${som(v)}`} style={{ flex: 1, height: v ? `${Math.max(4, (v / maxDay) * 100)}%` : 3, borderRadius: 3, background: v ? "#fff" : "rgba(255,255,255,0.15)", opacity: d > t ? 0.3 : 1 }} />;
          })}
        </div>
        <div className="between small mu" style={{ marginTop: 4 }}><span>1</span><span>{Math.ceil(dim / 2)}</span><span>{dim}</span></div>
      </section>

      {cats.length > 0 && (
        <section className="glass card">
          <h2 className="h2" style={{ marginBottom: 6 }}>⛽ Xarajatlar</h2>
          {cats.map((c) => {
            const v = Number(c.total), p = pcats.get(c.cat);
            return (
              <div key={c.cat} className="item" style={{ alignItems: "center" }}>
                <span style={{ flex: 1, fontWeight: 600 }}>{c.cat}</span>
                {p ? <span className="small mu">{v > p ? "▲" : "▼"} {som(p)}</span> : null}
                <b>{som(v)}</b>
              </div>
            );
          })}
          {cur.income > 0 && <div className="small mu" style={{ marginTop: 6 }}>Xarajat daromadning {Math.round((cur.exp / cur.income) * 100)}% ini tashkil qildi</div>}
        </section>
      )}

      {entries.length > 0 && (
        <details className="glass" style={{ borderRadius: 22 }}>
          <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontWeight: 800 }}>🧾 Barcha yozuvlar</span><span className="sub">{entries.length}</span></summary>
          <div style={{ padding: "0 16px 8px" }}>
            {entries.map((e) => (
              <div key={e.id} className="item" style={{ alignItems: "center" }}>
                <span style={{ flex: 1 }}>
                  <b style={{ color: e.kind === "in" ? "#BBF7D0" : "#FECACA" }}>{e.kind === "in" ? "+" : "−"}{som(Number(e.amount))}</b>
                  <span className="small mu"> {e.kind === "in" ? [e.orders && `${e.orders} buyurtma`, e.hours && `${Number(e.hours)} soat`, e.km && `${e.km} km`].filter(Boolean).join(" · ") : `${e.cat}${e.note ? " · " + e.note : ""}`}</span>
                  <span className="small mu" style={{ display: "block" }}>{shortDate(e.day)}</span>
                </span>
                <form action={deleteYxAction}><input type="hidden" name="id" value={e.id} /><button type="submit" aria-label="Oʻchirish" style={{ opacity: 0.45, padding: 6 }}><Icon name="trash" size={15} /></button></form>
              </div>
            ))}
          </div>
        </details>
      )}

      <p className="small mu" style={{ textAlign: "center", lineHeight: 1.6 }}>Botga yozish mumkin:<br /><b>yandex 350000</b> · <b>yandex 350 ming 12 zakaz 9 soat</b><br /><b>yandex gaz 60000</b> · <b>yandex komissiya 45000</b><br />Daromad va xarajatlar Hamyonga ham avtomatik tushadi.</p>
    </main>
  );
}
