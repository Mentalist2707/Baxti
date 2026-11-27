import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { monthName, niceDate, todayStr } from "@/lib/time";
import { Header, Seg } from "@/components/ui";
import { Face, MOODS } from "@/components/Icon";
import { saveJournal } from "../../actions";

const COL: Record<number, string> = { 1: "#FCA5A5", 2: "#FDBA74", 3: "#FDE68A", 4: "#C4B5FD", 5: "#FFFFFF" };

export default async function Kundalik({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const uid = await getUserId();
  if (!uid) return null;
  const t = todayStr();
  const { day: qd } = await searchParams;
  const day = qd && /^\d{4}-\d{2}-\d{2}$/.test(qd) && qd <= t ? qd : t;
  const [y, m] = day.split("-").map(Number);
  const first = `${y}-${String(m).padStart(2, "0")}-01`;
  const [cur, month] = await Promise.all([
    sql<{ mood: number | null; grateful: string | null; learned: string | null }>`SELECT mood, grateful, learned FROM journal WHERE user_id = ${uid} AND day = ${day}`,
    sql<{ d: number; mood: number | null }>`SELECT EXTRACT(DAY FROM day)::int AS d, mood FROM journal WHERE user_id = ${uid} AND day >= ${first} AND day < (${first}::date + interval '1 month')`,
  ]);
  const j = cur[0];
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const md = new Map(month.map((r) => [r.d, r.mood]));
  const moods = month.map((r) => r.mood).filter(Boolean) as number[];
  const avg = moods.length ? Math.round(moods.reduce((a, b) => a + b, 0) / moods.length) : 0;

  return (
    <main className="wrap">
      <Header title="Kundalik" sub={niceDate(day)} />
      <Seg active="kundalik" items={[{ key: "odatlar", label: "Odatlar", href: "/osish" }, { key: "maqsadlar", label: "Maqsad", href: "/maqsadlar" }, { key: "kundalik", label: "Kundalik", href: "/kundalik" }, { key: "zikr", label: "Zikr", href: "/zikr" }]} />

      <form action={saveJournal} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <input type="hidden" name="day" value={day} />
        <section className="glass card">
          <h2 className="h2" style={{ marginBottom: 12 }}>Kayfiyat qanday?</h2>
          <div className="between">
            {[1, 2, 3, 4, 5].map((v) => (
              <label key={v} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 600 }}>
                <input type="radio" name="mood" value={v} defaultChecked={j?.mood === v} style={{ position: "absolute", opacity: 0 }} />
                <span className="mood moodpick"><Face level={v} size={30} /></span>
                {MOODS[v - 1]}
              </label>
            ))}
          </div>
        </section>
        <section className="glass card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <label style={{ fontSize: 14, fontWeight: 700 }}>Bugun nimaga minnatdorman?</label>
          <textarea name="grateful" rows={3} defaultValue={j?.grateful ?? ""} className="field" placeholder="Kichik narsa ham boʻladi…" />
          <label style={{ fontSize: 14, fontWeight: 700 }}>Bugun nima oʻrgandim?</label>
          <textarea name="learned" rows={3} defaultValue={j?.learned ?? ""} className="field" placeholder="Bitta fikr, bitta fakt…" />
          <button type="submit" className="btn">Saqlash</button>
        </section>
      </form>
      <style>{`label:has(input[name=mood]:checked) .moodpick{background:#fff;color:#9D174D}`}</style>

      <section className="glass card">
        <div className="between">
          <h2 className="h2">{monthName(m)} kayfiyati</h2>
          {avg > 0 && <span className="sub">Oʻrtacha: {MOODS[avg - 1]}</span>}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 6, marginTop: 12 }}>
          {Array.from({ length: dim }, (_, i) => i + 1).map((d) => {
            const ds = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            const v = md.get(d);
            const fut = ds > t;
            return (
              <a key={d} href={fut ? undefined : `/kundalik?day=${ds}`} style={{ aspectRatio: "1", borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, background: v ? COL[v] : "rgba(255,255,255,0.1)", color: v ? "#4C1D95" : "rgba(255,255,255,0.75)", border: ds === day ? "2px solid #fff" : fut ? "1.5px dashed rgba(255,255,255,0.3)" : "none" }}>{d}</a>
            );
          })}
        </div>
        <div className="row" style={{ gap: 10, marginTop: 10, flexWrap: "wrap" }}>
          {[1, 2, 3, 4, 5].map((k) => <span key={k} className="row small mu" style={{ gap: 4, fontWeight: 600 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: COL[k] }} />{MOODS[k - 1]}</span>)}
        </div>
      </section>
    </main>
  );
}
