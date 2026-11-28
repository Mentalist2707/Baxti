import Link from "next/link";
import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { monthName, shortDate, som, todayStr } from "@/lib/time";
import { monthBounds } from "@/lib/health";
import { monthCats } from "@/lib/money";
import { bolimlar } from "@/lib/queries";
import { Header, Chip } from "@/components/ui";
import Icon from "@/components/Icon";
import { addTx, deleteTx, addDebt, closeDebt } from "../../actions";

const BAR = ["#FFFFFF", "#FDE68A", "#C4B5FD", "#A7F3D0", "#FBCFE8", "#BAE6FD", "rgba(255,255,255,0.35)"];

export default async function Hamyon({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const uid = await getUserId();
  if (!uid) return null;
  const t = todayStr();
  const { m: qm } = await searchParams;
  const base = qm && /^\d{4}-\d{2}$/.test(qm) && `${qm}-01` <= t ? `${qm}-01` : t;
  const [f, nf] = monthBounds(base, 0);
  const [pf, pnf] = monthBounds(base, 1);
  const [y, m] = f.split("-").map(Number);
  const isCur = t >= f && t < nf;
  const [sum, cats, prevCats, txs, debts, bl, daily] = await Promise.all([
    sql<{ inn: string; out: string }>`SELECT COALESCE(SUM(amount) FILTER (WHERE kind='in'),0) AS inn, COALESCE(SUM(amount) FILTER (WHERE kind='out'),0) AS out FROM transactions WHERE user_id = ${uid} AND day >= ${f} AND day < ${nf}`,
    monthCats(uid, f, nf),
    monthCats(uid, pf, pnf),
    sql<{ id: number; amount: string; kind: string; bolim: string | null; note: string | null; day: string }>`SELECT id, amount, kind, bolim, note, to_char(day,'YYYY-MM-DD') AS day FROM transactions WHERE user_id = ${uid} AND day >= ${f} AND day < ${nf} ORDER BY day DESC, id DESC LIMIT 60`,
    sql<{ id: number; person: string; amount: string; direction: string; due_date: string | null }>`SELECT id, person, amount, direction, to_char(due_date,'YYYY-MM-DD') AS due_date FROM debts WHERE user_id = ${uid} AND NOT closed ORDER BY due_date NULLS LAST`,
    bolimlar(uid),
    sql<{ d: number; total: string }>`SELECT EXTRACT(DAY FROM day)::int AS d, SUM(amount) AS total FROM transactions WHERE user_id = ${uid} AND kind = 'out' AND day >= ${f} AND day < ${nf} GROUP BY 1`,
  ]);
  const inn = Number(sum[0].inn), out = Number(sum[0].out);
  const prevOut = prevCats.reduce((a, c) => a + Number(c.total), 0);
  const pm = new Map(prevCats.map((c) => [c.bolim, Number(c.total)]));
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const daysSoFar = isCur ? Number(t.slice(8)) : dim;
  const dMap = new Map(daily.map((d) => [d.d, Number(d.total)]));
  const dMax = Math.max(1, ...daily.map((d) => Number(d.total)));
  const prevMonth = pf.slice(0, 7), nextMonth = nf.slice(0, 7);

  return (
    <main className="wrap">
      <Header title="Hamyon" sub={`${monthName(m)} ${y}`} right={
        <div className="row" style={{ gap: 6 }}>
          <Link href={`/hamyon?m=${prevMonth}`} aria-label="Oldingi oy" className="iconbtn glass" style={{ width: 40, height: 40 }}><Icon name="back" size={18} /></Link>
          {!isCur && <Link href={`/hamyon?m=${nextMonth}`} aria-label="Keyingi oy" className="iconbtn glass" style={{ width: 40, height: 40, transform: "scaleX(-1)" }}><Icon name="back" size={18} /></Link>}
        </div>
      } />

      <Link href="/yandex" className="glass card row" style={{ padding: "12px 16px", borderRadius: 20 }}><span style={{ fontSize: 22 }}>🚕</span><span style={{ fontWeight: 700, flex: 1 }}>Yandex Pro</span><span className="sub">daromad va hisobot →</span></Link>

      <section className="white" style={{ borderRadius: 26, padding: 18 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink-mu)" }}>Oy qoldigʻi</div>
        <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: -1, marginTop: 2 }}>{som(inn - out)} <span style={{ fontSize: 16, color: "var(--ink-mu)" }}>soʻm</span></div>
        <div className="grid2" style={{ marginTop: 14 }}>
          <div style={{ borderRadius: 16, padding: 12, background: "#ECFDF5", color: "#065F46" }}><div style={{ fontSize: 12, fontWeight: 700 }}>Kirim</div><div style={{ fontSize: 18, fontWeight: 800 }}>{som(inn)}</div></div>
          <div style={{ borderRadius: 16, padding: 12, background: "#FDF2F8", color: "#9D174D" }}><div style={{ fontSize: 12, fontWeight: 700 }}>Chiqim</div><div style={{ fontSize: 18, fontWeight: 800 }}>{som(out)}</div></div>
        </div>
        <div className="between" style={{ marginTop: 12, fontSize: 13, color: "var(--ink-mu)", fontWeight: 600, flexWrap: "wrap" }}>
          <span>Kuniga oʻrtacha: <b style={{ color: "var(--ink)" }}>{som(out / Math.max(1, daysSoFar))}</b></span>
          {prevOut > 0 && <span>Oʻtgan oy: {som(prevOut)} <b style={{ color: out > prevOut ? "#9D174D" : "#065F46" }}>{out >= prevOut ? "▲" : "▼"}{Math.abs(Math.round(((out - prevOut) / prevOut) * 100))}%</b></span>}
        </div>
      </section>

      {isCur && (
        <details className="white" style={{ borderRadius: 24 }}>
          <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontSize: 17, fontWeight: 800 }}>＋ Kirim / chiqim</span><Icon name="wallet" size={20} /></summary>
          <form action={addTx} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="grid2" style={{ gap: 8 }}>
              <label className="row" style={{ gap: 6, height: 44, borderRadius: 14, background: "#FDF2F8", padding: "0 12px", fontWeight: 700, color: "#9D174D" }}><input type="radio" name="kind" value="out" defaultChecked /> Chiqim</label>
              <label className="row" style={{ gap: 6, height: 44, borderRadius: 14, background: "#ECFDF5", padding: "0 12px", fontWeight: 700, color: "#065F46" }}><input type="radio" name="kind" value="in" /> Kirim</label>
            </div>
            <input name="amount" required inputMode="numeric" placeholder="Summa, soʻm" className="field" />
            <input name="bolim" list="bolimlar" placeholder="Nimaga: Ovqat, Taksi, Kitob…" className="field" autoComplete="off" />
            <datalist id="bolimlar">{bl.map((x) => <option key={x} value={x} />)}</datalist>
            <input name="note" placeholder="Izoh (ixtiyoriy)" className="field" />
            <input name="day" type="date" defaultValue={t} className="field" />
            <button type="submit" className="btn" style={{ background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>Saqlash</button>
            <p style={{ margin: 0, fontSize: 12, color: "var(--ink-mu)" }}>Tezroq yoʻli — botga yozing: <b>tushlik 35000</b> · <b>taksi 15 ming</b> · <b>+600000 maosh</b></p>
          </form>
        </details>
      )}

      <section className="glass card">
        <div className="between" style={{ marginBottom: 10 }}><h2 className="h2">📊 Nimaga qancha ketdi</h2><span className="sub">{cats.length} ta toifa</span></div>
        {cats.length === 0 && <div className="empty">Bu oyda xarajat yozilmagan.</div>}
        {cats.length > 0 && (
          <div style={{ display: "flex", height: 12, borderRadius: 8, overflow: "hidden", gap: 2, marginBottom: 6 }}>
            {cats.map((c, i) => <span key={c.bolim} style={{ width: `${(Number(c.total) / out) * 100}%`, background: BAR[Math.min(i, BAR.length - 1)] }} />)}
          </div>
        )}
        {cats.map((c, i) => {
          const v = Number(c.total), p = pm.get(c.bolim);
          const d = p ? Math.round(((v - p) / p) * 100) : null;
          return (
            <div key={c.bolim} className="item" style={{ alignItems: "center", padding: "10px 0" }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: BAR[Math.min(i, BAR.length - 1)], flex: "none" }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{c.bolim}</div>
                <div className="small mu">{c.n} marta · {Math.round((v / out) * 100)}%{d != null ? ` · oʻtgan oyga nisbatan ${d >= 0 ? "▲" : "▼"}${Math.abs(d)}%` : prevOut ? " · yangi" : ""}</div>
              </div>
              <span style={{ fontWeight: 800 }}>{som(v)}</span>
            </div>
          );
        })}
      </section>

      {daily.length > 0 && (
        <section className="glass card">
          <h2 className="h2" style={{ marginBottom: 10 }}>📅 Kunlar boʻyicha</h2>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 90 }}>
            {Array.from({ length: dim }, (_, i) => i + 1).map((d) => {
              const v = dMap.get(d) ?? 0;
              return <div key={d} title={`${d}: ${som(v)}`} style={{ flex: 1, height: `${v ? Math.max(4, (v / dMax) * 100) : 2}%`, borderRadius: 3, background: v ? "#fff" : "rgba(255,255,255,0.15)" }} />;
            })}
          </div>
          <div className="between small mu" style={{ marginTop: 6 }}><span>1</span><span>{dim}</span></div>
        </section>
      )}

      {isCur && (
        <section className="glass card">
          <div className="between"><h2 className="h2">Qarzlar</h2><span className="sub">{debts.length} ta</span></div>
          {debts.map((d) => (
            <div key={d.id} className="row" style={{ marginTop: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{d.person}</div>
                <div className="small mu">{d.direction === "they_owe" ? "Menga qaytarishi kerak" : "Men qaytarishim kerak"}{d.due_date ? ` · muddat ${shortDate(d.due_date)}` : ""}</div>
              </div>
              <span style={{ fontSize: 16, fontWeight: 800, color: d.direction === "they_owe" ? "#BBF7D0" : "#fff" }}>{d.direction === "they_owe" ? "+" : "−"}{som(Number(d.amount))}</span>
              <form action={closeDebt}><input type="hidden" name="id" value={d.id} /><button type="submit" aria-label="Yopildi" className="iconbtn" style={{ width: 36, height: 36, borderRadius: 11, background: "rgba(255,255,255,0.18)" }}><Icon name="check" size={16} sw={2.8} /></button></form>
            </div>
          ))}
          <details style={{ marginTop: 10 }}>
            <summary className="sub">＋ Qarz qoʻshish</summary>
            <form action={addDebt} style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
              <input name="person" required placeholder="Kim?" className="field" />
              <input name="amount" required inputMode="numeric" placeholder="Summa, soʻm" className="field" />
              <select name="direction" className="field" defaultValue="they_owe"><option value="they_owe" style={{ color: "#000" }}>Menga qaytarishi kerak</option><option value="i_owe" style={{ color: "#000" }}>Men qaytarishim kerak</option></select>
              <input name="due_date" type="date" className="field" />
              <button type="submit" className="btn">Saqlash</button>
            </form>
          </details>
        </section>
      )}

      <section className="glass card" style={{ padding: "6px 16px" }}>
        <div className="h2" style={{ padding: "10px 0 2px" }}>Barcha yozuvlar</div>
        {txs.length === 0 && <div className="empty">Hali yozuv yoʻq.</div>}
        {txs.map((x) => (
          <div key={x.id} className="item" style={{ alignItems: "center" }}>
            <span style={{ width: 38, height: 38, borderRadius: 12, background: "rgba(255,255,255,0.18)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Icon name={x.kind === "in" ? "arrowdown" : "arrowup"} size={18} /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{x.note || x.bolim || (x.kind === "in" ? "Kirim" : "Chiqim")}</div>
              <div className="row" style={{ gap: 6, marginTop: 3 }}>{x.bolim && x.note && <Chip>{x.bolim}</Chip>}<span className="small mu">{shortDate(x.day)}</span></div>
            </div>
            <span style={{ fontSize: 15, fontWeight: 800, color: x.kind === "in" ? "#BBF7D0" : "#fff" }}>{x.kind === "in" ? "+" : "−"}{som(Number(x.amount))}</span>
            <form action={deleteTx}><input type="hidden" name="id" value={x.id} /><button type="submit" aria-label="Oʻchirish" style={{ opacity: 0.45, padding: 4 }}><Icon name="trash" size={15} /></button></form>
          </div>
        ))}
      </section>
    </main>
  );
}
