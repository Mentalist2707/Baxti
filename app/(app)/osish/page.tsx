import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { addDays, HAFTA_QISQA, todayStr, weekDays } from "@/lib/time";
import { streak } from "@/lib/queries";
import { Header, Seg } from "@/components/ui";
import Icon, { HABIT_ICONS } from "@/components/Icon";
import { addHabit, toggleHabit, deleteHabit } from "../../actions";

export default async function Osish() {
  const uid = await getUserId();
  if (!uid) return null;
  const t = todayStr();
  const [habits, logs] = await Promise.all([
    sql<{ id: number; name: string; icon: string; target: string | null }>`SELECT id, name, icon, target FROM habits WHERE user_id = ${uid} AND NOT archived ORDER BY id`,
    sql<{ habit_id: number; day: string }>`SELECT habit_id, to_char(day,'YYYY-MM-DD') AS day FROM habit_logs WHERE habit_id IN (SELECT id FROM habits WHERE user_id = ${uid}) AND day > ${addDays(t, -400)}`,
  ]);
  const by = new Map<number, Set<string>>();
  logs.forEach((l) => (by.get(l.habit_id) ?? by.set(l.habit_id, new Set()).get(l.habit_id)!).add(l.day));
  const week = weekDays(t);
  const doneToday = habits.filter((h) => by.get(h.id)?.has(t)).length;
  const streaks = habits.map((h) => ({ h, s: streak(by.get(h.id) ?? new Set(), t, addDays) }));
  const top = streaks.sort((a, b) => b.s - a.s)[0];

  return (
    <main className="wrap">
      <Header title="Oʻsish" sub="Odatlar · Maqsad · Kundalik · Zikr" />
      <Seg active="odatlar" items={[{ key: "odatlar", label: "Odatlar", href: "/osish" }, { key: "maqsadlar", label: "Maqsad", href: "/maqsadlar" }, { key: "kundalik", label: "Kundalik", href: "/kundalik" }, { key: "zikr", label: "Zikr", href: "/zikr" }]} />

      {habits.length > 0 && (
        <div className="row white" style={{ borderRadius: 22, padding: "14px 16px", gap: 14 }}>
          <span style={{ width: 44, height: 44, borderRadius: 14, background: "linear-gradient(135deg,#F97316,#DB2777)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Icon name="flame" size={24} sw={2.2} /></span>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#4C1D95" }}>Bugun {doneToday}/{habits.length} bajarildi</div>
            {top && top.s > 0 && <div style={{ fontSize: 13, fontWeight: 600, color: "var(--ink-mu)" }}>Eng uzun seriya: {top.h.name} — {top.s} kun</div>}
          </div>
        </div>
      )}

      {habits.map((h) => {
        const days = by.get(h.id) ?? new Set();
        const on = days.has(t);
        const st = streak(days, t, addDays);
        return (
          <div key={h.id} className="glass" style={{ borderRadius: 22, padding: 14 }}>
            <div className="row">
              <span style={{ width: 40, height: 40, borderRadius: 13, background: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Icon name={h.icon} size={20} sw={2.1} /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 16, fontWeight: 700 }}>{h.name}</div>
                <div className="row" style={{ gap: 4, fontSize: 12, fontWeight: 700, color: "#FED7AA", marginTop: 2 }}>
                  <Icon name="flame" size={14} sw={2.3} />{st} kun{h.target && <span className="mu" style={{ fontWeight: 600 }}> · {h.target}</span>}
                </div>
              </div>
              <form action={toggleHabit}>
                <input type="hidden" name="id" value={h.id} />
                <button type="submit" aria-label={on ? "Bekor qilish" : "Bajarildi"} style={{ width: 46, height: 46, borderRadius: 15, background: on ? "#fff" : "transparent", border: on ? 0 : "2px solid rgba(255,255,255,0.7)", color: "#9D174D", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {on && <Icon name="check" size={20} sw={3} />}
                </button>
              </form>
            </div>
            <div className="between" style={{ marginTop: 12 }}>
              {week.map((d, i) => (
                <form key={d} action={toggleHabit} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                  <input type="hidden" name="id" value={h.id} />
                  <input type="hidden" name="day" value={d} />
                  <span className="mu" style={{ fontSize: 10, fontWeight: 600 }}>{HAFTA_QISQA[i]}</span>
                  <button type="submit" disabled={d > t} aria-label={d} className={"dot7" + (days.has(d) ? " on" : d > t ? " fut" : "")} />
                </form>
              ))}
              <form action={deleteHabit}><input type="hidden" name="id" value={h.id} /><button type="submit" aria-label="Odatni oʻchirish" style={{ opacity: 0.45, padding: 4 }}><Icon name="trash" size={16} /></button></form>
            </div>
          </div>
        );
      })}

      <details className="white" style={{ borderRadius: 24 }} open={habits.length === 0}>
        <summary className="between" style={{ padding: "14px 16px" }}>
          <span style={{ fontSize: 17, fontWeight: 800 }}>＋ Yangi odat</span>
          <Icon name="flame" size={20} />
        </summary>
        <form action={addHabit} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
          <input name="name" required placeholder="Masalan: Sport, Kitob, 20 ta soʻz" className="field" />
          <input name="target" placeholder="Maqsad (ixtiyoriy): 30 daqiqa, 30 bet…" className="field" />
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink-mu)" }}>Belgi</div>
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            {HABIT_ICONS.map((ic, i) => (
              <label key={ic} style={{ width: 44, height: 44, borderRadius: 13, background: "#F5F0FB", color: "#4C1D95", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
                <input type="radio" name="icon" value={ic} defaultChecked={i === 0} style={{ position: "absolute", opacity: 0 }} />
                <Icon name={ic} size={20} />
              </label>
            ))}
          </div>
          <button type="submit" className="btn" style={{ background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>Qoʻshish</button>
        </form>
      </details>
      <style>{`label:has(input[name=icon]:checked){outline:2px solid #7E22CE}`}</style>
    </main>
  );
}
