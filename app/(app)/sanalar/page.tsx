import Link from "next/link";
import { getUserId } from "@/lib/auth";
import { leftText, listDates, type ImpDate } from "@/lib/dates";
import { niceDate, todayStr } from "@/lib/time";
import { Header } from "@/components/ui";
import Icon from "@/components/Icon";
import { addDate, deleteDate, toggleDateRemind } from "../../actions";

const EMOJI = ["🎂", "💍", "🎓", "✈️", "🕌", "🌙", "🏥", "💼", "❤️", "🎉", "📌"];

export default async function Sanalar() {
  const uid = await getUserId();
  if (!uid) return null;
  const t = todayStr();
  const all = await listDates(uid, t);
  const soon = all.filter((d) => d.left >= 0);
  const past = all.filter((d) => d.left < 0);
  const hero = soon[0];

  return (
    <main className="wrap">
      <Header title="Muhim sanalar" sub={`${soon.length} ta yaqinlashayotgan sana`} back="/" />

      {hero && (
        <section className="white" style={{ borderRadius: 24, padding: 20, textAlign: "center" }}>
          <div style={{ fontSize: 38 }}>{hero.emoji}</div>
          <div style={{ fontSize: 18, fontWeight: 800, color: "#4C1D95" }}>{hero.title}</div>
          <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.1, color: "#DB2777", marginTop: 4 }}>{hero.left === 0 ? "Bugun!" : hero.left}</div>
          {hero.left > 0 && <div style={{ fontWeight: 700, color: "var(--ink-mu)" }}>kun qoldi</div>}
          <div className="small" style={{ color: "var(--ink-mu)", fontWeight: 600, marginTop: 4 }}>{niceDate(hero.next)}{hero.years ? ` · ${hero.years} yil` : ""}</div>
        </section>
      )}

      <section className="glass card" style={{ padding: "6px 16px" }}>
        {soon.length === 0 && <div className="empty">Hali sana qoʻshilmagan. Pastdan qoʻshing.</div>}
        {soon.map((d) => <Row key={d.id} d={d} />)}
      </section>

      {past.length > 0 && (
        <details className="glass" style={{ borderRadius: 22 }}>
          <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontWeight: 800 }}>Oʻtgan sanalar</span><span className="sub">{past.length}</span></summary>
          <div style={{ padding: "0 16px 8px" }}>{past.map((d) => <Row key={d.id} d={d} />)}</div>
        </details>
      )}

      <details className="white" style={{ borderRadius: 24 }} open={all.length === 0}>
        <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontSize: 16, fontWeight: 800 }}>＋ Sana qoʻshish</span></summary>
        <form action={addDate} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
          <input name="title" required placeholder="Nomi (masalan: Onamning tugʻilgan kuni)" className="field" />
          <input type="date" name="day" required defaultValue={t} className="field" />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {EMOJI.map((e, i) => (
              <label key={e} style={{ cursor: "pointer" }}>
                <input type="radio" name="emoji" value={e} defaultChecked={i === EMOJI.length - 1} style={{ display: "none" }} className="emo" />
                <span className="emo-b" style={{ display: "inline-flex", width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", fontSize: 20, background: "rgba(124,58,237,0.08)" }}>{e}</span>
              </label>
            ))}
          </div>
          <label className="row" style={{ gap: 8, fontWeight: 600, color: "var(--ink-mu)" }}><input type="checkbox" name="yearly" /> Har yili takrorlanadi (tugʻilgan kun, yubiley)</label>
          <button type="submit" className="btn" style={{ background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>Qoʻshish</button>
        </form>
      </details>
      <style>{`.emo:checked + .emo-b{background:linear-gradient(135deg,#7E22CE,#DB2777)!important;box-shadow:0 0 0 2px #fff inset}`}</style>
      <p className="small mu" style={{ textAlign: "center" }}>Bot 7 kun, 1 kun oldin va oʻsha kuni ertalab eslatadi. Imtihon sanalari Imtihon boʻlimidan avtomatik qoʻshiladi.</p>
    </main>
  );
}

function Row({ d }: { d: ImpDate }) {
  const near = d.left >= 0 && d.left <= 7;
  return (
    <div className="item" style={{ alignItems: "center", gap: 12 }}>
      <span style={{ fontSize: 24, width: 32, textAlign: "center" }}>{d.emoji}</span>
      <span style={{ flex: 1 }}>
        <span style={{ display: "block", fontWeight: 700 }}>{d.title}</span>
        <span className="small mu">{niceDate(d.next)}{d.yearly ? " · har yili" : ""}{d.years ? ` · ${d.years} yil` : ""}</span>
      </span>
      <span className={near ? "chip" : "sub"} style={near ? { background: "#fff", color: "#DB2777", fontWeight: 800 } : { fontWeight: 700 }}>{leftText(d.left)}</span>
      {d.kind === "date" ? (
        <>
          <form action={toggleDateRemind}><input type="hidden" name="id" value={d.id} /><button type="submit" aria-label="Eslatma" style={{ opacity: d.remind ? 0.9 : 0.35, padding: 4 }}><Icon name="bell" size={15} /></button></form>
          <form action={deleteDate}><input type="hidden" name="id" value={d.id} /><button type="submit" aria-label="Oʻchirish" style={{ opacity: 0.4, padding: 4 }}><Icon name="trash" size={15} /></button></form>
        </>
      ) : (
        <Link href={`/imtihon/${d.id.slice(1)}`} className="sub">→</Link>
      )}
    </div>
  );
}
