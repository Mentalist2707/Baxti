import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { shortDate } from "@/lib/time";
import { Header, Seg } from "@/components/ui";
import Icon from "@/components/Icon";
import { addGoal, addStep, toggleStep, deleteGoal } from "../../actions";

export default async function Maqsadlar() {
  const uid = await getUserId();
  if (!uid) return null;
  const [goals, steps, habits] = await Promise.all([
    sql<{ id: number; title: string; deadline: string | null }>`SELECT id, title, to_char(deadline,'YYYY-MM-DD') AS deadline FROM goals WHERE user_id = ${uid} ORDER BY done, deadline NULLS LAST, id`,
    sql<{ id: number; goal_id: number; title: string; done: boolean }>`SELECT s.id, s.goal_id, s.title, s.done FROM goal_steps s JOIN goals g ON g.id = s.goal_id WHERE g.user_id = ${uid} ORDER BY s.position, s.id`,
    sql<{ goal_id: number; name: string }>`SELECT goal_id, name FROM habits WHERE user_id = ${uid} AND goal_id IS NOT NULL AND NOT archived`,
  ]);

  return (
    <main className="wrap">
      <Header title="Maqsadlar" sub={`${goals.length} ta maqsad`} />
      <Seg active="maqsadlar" items={[{ key: "odatlar", label: "Odatlar", href: "/osish" }, { key: "maqsadlar", label: "Maqsad", href: "/maqsadlar" }, { key: "kundalik", label: "Kundalik", href: "/kundalik" }, { key: "zikr", label: "Zikr", href: "/zikr" }]} />

      {goals.map((g) => {
        const st = steps.filter((s) => s.goal_id === g.id);
        const pct = st.length ? Math.round((st.filter((s) => s.done).length / st.length) * 100) : 0;
        const hb = habits.filter((h) => h.goal_id === g.id);
        return (
          <div key={g.id} className="glass card">
            <div className="row" style={{ alignItems: "flex-start" }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 17, fontWeight: 800 }}>{g.title}</div>
                {g.deadline && <div className="small mu" style={{ fontWeight: 600, marginTop: 3 }}>Muddat: {shortDate(g.deadline)} ({g.deadline})</div>}
              </div>
              <span style={{ fontSize: 26, fontWeight: 800 }}>{pct}%</span>
            </div>
            <div className="bar" style={{ height: 8, margin: "12px 0 8px" }}><i style={{ width: `${pct}%` }} /></div>
            {st.map((s) => (
              <form key={s.id} action={toggleStep}>
                <input type="hidden" name="id" value={s.id} />
                <button type="submit" className="row" style={{ gap: 10, padding: "6px 0", width: "100%", textAlign: "left", fontSize: 14, fontWeight: 600 }}>
                  <span style={{ width: 20, height: 20, borderRadius: 6, flex: "none", display: "flex", alignItems: "center", justifyContent: "center", background: s.done ? "#fff" : "transparent", border: s.done ? 0 : "2px solid rgba(255,255,255,0.7)", color: "#9D174D" }}>{s.done && <Icon name="check" size={12} sw={3.4} />}</span>
                  <span className={s.done ? "done-txt" : ""}>{s.title}</span>
                </button>
              </form>
            ))}
            <form action={addStep} className="row" style={{ gap: 8, marginTop: 8 }}>
              <input type="hidden" name="goal_id" value={g.id} />
              <input name="title" placeholder="Yangi bosqich…" className="field" style={{ height: 42, fontSize: 14 }} />
              <button type="submit" className="btn sm" style={{ height: 42, width: 42 }} aria-label="Bosqich qoʻshish"><Icon name="plus" size={18} sw={2.6} /></button>
            </form>
            <div className="between" style={{ marginTop: 10 }}>
              <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                {hb.map((h) => <span key={h.name} className="chip">Odat: {h.name}</span>)}
              </div>
              <form action={deleteGoal}><input type="hidden" name="id" value={g.id} /><button type="submit" aria-label="Maqsadni oʻchirish" style={{ opacity: 0.45, padding: 4 }}><Icon name="trash" size={16} /></button></form>
            </div>
          </div>
        );
      })}

      <details className="white" style={{ borderRadius: 24 }} open={goals.length === 0}>
        <summary className="between" style={{ padding: "14px 16px" }}>
          <span style={{ fontSize: 17, fontWeight: 800 }}>＋ Yangi maqsad</span>
          <Icon name="target" size={20} />
        </summary>
        <form action={addGoal} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
          <input name="title" required placeholder="Masalan: Nemis tili — B1" className="field" />
          <label style={{ fontSize: 13, fontWeight: 700, color: "var(--ink-mu)" }}>Muddat (ixtiyoriy)</label>
          <input name="deadline" type="date" className="field" />
          <label style={{ fontSize: 13, fontWeight: 700, color: "var(--ink-mu)" }}>Bosqichlar — har birini yangi qatorga</label>
          <textarea name="steps" rows={4} placeholder={"A1 kursini tugatish\nA2 grammatikasi\nImtihonga yozilish"} className="field" />
          <button type="submit" className="btn" style={{ background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>Qoʻshish</button>
        </form>
      </details>
    </main>
  );
}
