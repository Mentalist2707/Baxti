import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { monthName, shortDate, som, todayStr } from "@/lib/time";
import { bolimlar } from "@/lib/queries";
import { Header, Chip } from "@/components/ui";
import Icon from "@/components/Icon";
import { addTx, deleteTx, addDebt, closeDebt } from "../../actions";

const BAR = ["#FFFFFF", "#FDE68A", "#C4B5FD", "#A7F3D0", "#FBCFE8", "rgba(255,255,255,0.35)"];

export default async function Hamyon() {
  const uid = await getUserId();
  if (!uid) return null;
  const t = todayStr();
  const [y, m] = t.split("-").map(Number);
  const first = `${y}-${String(m).padStart(2, "0")}-01`;
  const [sum, cats, txs, debts, bl] = await Promise.all([
    sql<{ inn: string; out: string }>`SELECT COALESCE(SUM(amount) FILTER (WHERE kind='in'),0) AS inn, COALESCE(SUM(amount) FILTER (WHERE kind='out'),0) AS out FROM transactions WHERE user_id = ${uid} AND day >= ${first}`,
    sql<{ bolim: string | null; total: string }>`SELECT bolim, SUM(amount) AS total FROM transactions WHERE user_id = ${uid} AND kind='out' AND day >= ${first} GROUP BY bolim ORDER BY total DESC`,
    sql<{ id: number; amount: string; kind: string; bolim: string | null; note: string | null; day: string }>`SELECT id, amount, kind, bolim, note, to_char(day,'YYYY-MM-DD') AS day FROM transactions WHERE user_id = ${uid} ORDER BY day DESC, id DESC LIMIT 30`,
    sql<{ id: number; person: string; amount: string; direction: string; due_date: string | null }>`SELECT id, person, amount, direction, to_char(due_date,'YYYY-MM-DD') AS due_date FROM debts WHERE user_id = ${uid} AND NOT closed ORDER BY due_date NULLS LAST`,
    bolimlar(uid),
  ]);
  const inn = Number(sum[0].inn), out = Number(sum[0].out);
  const totalOut = cats.reduce((a, c) => a + Number(c.total), 0);
  const top = cats.slice(0, 5);
  const rest = cats.slice(5).reduce((a, c) => a + Number(c.total), 0);
  const parts = [...top.map((c) => ({ n: c.bolim || "Boshqa", v: Number(c.total) })), ...(rest ? [{ n: "Qolganlari", v: rest }] : [])];

  return (
    <main className="wrap">
      <Header title="Hamyon" sub={monthName(m)} />

      <section className="white" style={{ borderRadius: 26, padding: 18 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink-mu)" }}>Oy qoldigʻi</div>
        <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: -1, marginTop: 2 }}>{som(inn - out)} <span style={{ fontSize: 16, color: "var(--ink-mu)" }}>soʻm</span></div>
        <div className="grid2" style={{ marginTop: 14 }}>
          <div style={{ borderRadius: 16, padding: 12, background: "#ECFDF5", color: "#065F46" }}><div style={{ fontSize: 12, fontWeight: 700 }}>Kirim</div><div style={{ fontSize: 18, fontWeight: 800 }}>{som(inn)}</div></div>
          <div style={{ borderRadius: 16, padding: 12, background: "#FDF2F8", color: "#9D174D" }}><div style={{ fontSize: 12, fontWeight: 700 }}>Chiqim</div><div style={{ fontSize: 18, fontWeight: 800 }}>{som(out)}</div></div>
        </div>
      </section>

      <details className="white" style={{ borderRadius: 24 }}>
        <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontSize: 17, fontWeight: 800 }}>＋ Kirim / chiqim</span><Icon name="wallet" size={20} /></summary>
        <form action={addTx} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="grid2" style={{ gap: 8 }}>
            <label className="row" style={{ gap: 6, height: 44, borderRadius: 14, background: "#FDF2F8", padding: "0 12px", fontWeight: 700, color: "#9D174D" }}><input type="radio" name="kind" value="out" defaultChecked /> Chiqim</label>
            <label className="row" style={{ gap: 6, height: 44, borderRadius: 14, background: "#ECFDF5", padding: "0 12px", fontWeight: 700, color: "#065F46" }}><input type="radio" name="kind" value="in" /> Kirim</label>
          </div>
          <input name="amount" required inputMode="numeric" placeholder="Summa, soʻm" className="field" />
          <input name="bolim" list="bolimlar" placeholder="# Boʻlim: Ovqat, Yoʻl, Kitob…" className="field" autoComplete="off" />
          <datalist id="bolimlar">{bl.map((x) => <option key={x} value={x} />)}</datalist>
          <input name="note" placeholder="Izoh (ixtiyoriy)" className="field" />
          <input name="day" type="date" defaultValue={t} className="field" />
          <button type="submit" className="btn" style={{ background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>Saqlash</button>
        </form>
      </details>

      {parts.length > 0 && (
        <section className="glass card">
          <h2 className="h2" style={{ marginBottom: 10 }}>Nimaga ketdi</h2>
          <div style={{ display: "flex", height: 12, borderRadius: 8, overflow: "hidden", gap: 2 }}>
            {parts.map((p, i) => <span key={p.n} style={{ width: `${(p.v / totalOut) * 100}%`, background: BAR[i % BAR.length] }} />)}
          </div>
          <div className="row" style={{ flexWrap: "wrap", gap: 10, marginTop: 10 }}>
            {parts.map((p, i) => <span key={p.n} className="row" style={{ gap: 5, fontSize: 12, fontWeight: 600 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: BAR[i % BAR.length] }} />{p.n} {Math.round((p.v / totalOut) * 100)}%</span>)}
          </div>
        </section>
      )}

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
            <select name="direction" className="field" defaultValue="they_owe"><option value="they_owe">Menga qaytarishi kerak</option><option value="i_owe">Men qaytarishim kerak</option></select>
            <input name="due_date" type="date" className="field" />
            <button type="submit" className="btn">Saqlash</button>
          </form>
        </details>
      </section>

      <section className="glass card" style={{ padding: "6px 16px" }}>
        <div className="h2" style={{ padding: "10px 0 2px" }}>Soʻnggi</div>
        {txs.length === 0 && <div className="empty">Hali yozuv yoʻq.</div>}
        {txs.map((x) => (
          <div key={x.id} className="item" style={{ alignItems: "center" }}>
            <span style={{ width: 38, height: 38, borderRadius: 12, background: "rgba(255,255,255,0.18)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Icon name={x.kind === "in" ? "arrowdown" : "arrowup"} size={18} /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{x.note || x.bolim || (x.kind === "in" ? "Kirim" : "Chiqim")}</div>
              <div className="row" style={{ gap: 6, marginTop: 3 }}>{x.bolim && <Chip>{x.bolim}</Chip>}<span className="small mu">{shortDate(x.day)}</span></div>
            </div>
            <span style={{ fontSize: 15, fontWeight: 800, color: x.kind === "in" ? "#BBF7D0" : "#fff" }}>{x.kind === "in" ? "+" : "−"}{som(Number(x.amount))}</span>
            <form action={deleteTx}><input type="hidden" name="id" value={x.id} /><button type="submit" aria-label="Oʻchirish" style={{ opacity: 0.45, padding: 4 }}><Icon name="trash" size={15} /></button></form>
          </div>
        ))}
      </section>
    </main>
  );
}
