import Link from "next/link";
import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { todayStr } from "@/lib/time";
import { Header } from "@/components/ui";
import Icon from "@/components/Icon";
import { addSubject } from "../../actions";

export default async function Imtihon() {
  const uid = await getUserId();
  if (!uid) return null;
  const t = todayStr();
  const subs = await sql<{ id: string; name: string; exam_date: string | null; total: number; learned: number; due: number; seen: number; correct: number; wrong: number }>`
    SELECT s.id::text, s.name, to_char(s.exam_date,'YYYY-MM-DD') AS exam_date,
      COUNT(q.id) FILTER (WHERE q.correct >= 0)::int AS total,
      COUNT(p.question_id) FILTER (WHERE p.box >= 3)::int AS learned,
      COUNT(q.id) FILTER (WHERE q.correct >= 0 AND (p.question_id IS NULL OR p.next_review <= ${t}))::int AS due,
      COUNT(p.question_id)::int AS seen,
      COALESCE(SUM(p.correct),0)::int AS correct, COALESCE(SUM(p.wrong),0)::int AS wrong
    FROM exam_subjects s LEFT JOIN exam_questions q ON q.subject_id = s.id LEFT JOIN exam_progress p ON p.question_id = q.id AND p.user_id = ${uid}
    WHERE s.user_id = ${uid} GROUP BY s.id ORDER BY s.exam_date NULLS LAST, s.id`;

  return (
    <main className="wrap">
      <Header title="Imtihon" sub={`${subs.length} ta fan`} back="/" />
      {subs.length === 0 && <div className="glass card empty">Hali fan yoʻq. Pastdan qoʻshing.</div>}
      {subs.map((s) => {
        const pct = s.total ? Math.round((s.learned / s.total) * 100) : 0;
        const acc = s.correct + s.wrong ? Math.round((s.correct / (s.correct + s.wrong)) * 100) : null;
        const left = s.exam_date ? Math.ceil((Date.parse(s.exam_date) - Date.parse(t)) / 864e5) : null;
        return (
          <Link key={s.id} href={`/imtihon/${s.id}`} className="glass card" style={{ display: "block" }}>
            <div className="row" style={{ alignItems: "flex-start" }}>
              <span style={{ width: 44, height: 44, borderRadius: 14, background: "#fff", color: "#7E22CE", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Icon name="book" size={22} sw={2.1} /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 18, fontWeight: 800 }}>{s.name}</div>
                <div className="small mu" style={{ marginTop: 2 }}>{s.total} ta savol · {s.learned} tasi yodlandi{acc != null ? ` · aniqlik ${acc}%` : ""}</div>
              </div>
              <span style={{ fontSize: 24, fontWeight: 800 }}>{pct}%</span>
            </div>
            <div className="bar" style={{ height: 8, marginTop: 12 }}><i style={{ width: `${pct}%` }} /></div>
            <div className="between" style={{ marginTop: 10 }}>
              <span className="chip" style={{ fontSize: 12 }}>{s.due ? `Bugun ${Math.min(10, s.due)} ta savol` : "Bugungi mashq tugagan ✓"}</span>
              {left != null && <span className="sub" style={{ color: left <= 7 ? "#FED7AA" : undefined }}>{left > 0 ? `Imtihongacha ${left} kun` : left === 0 ? "Imtihon bugun!" : "Imtihon oʻtgan"}</span>}
            </div>
          </Link>
        );
      })}

      <details className="white" style={{ borderRadius: 24 }}>
        <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontSize: 17, fontWeight: 800 }}>＋ Yangi fan</span></summary>
        <form action={addSubject} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          <input name="name" required placeholder="Fan nomi: masalan, Farmakologiya" className="field" />
          <label style={{ fontSize: 13, fontWeight: 700, color: "var(--ink-mu)" }}>Imtihon sanasi (ixtiyoriy)</label>
          <input name="exam_date" type="date" className="field" />
          <button type="submit" className="btn" style={{ background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>Qoʻshish</button>
          <p style={{ margin: 0, fontSize: 12, color: "var(--ink-mu)" }}>Savollarni fan ichida bittalab qoʻshasiz yoki menga tashlasangiz, hammasini birdan yuklab qoʻyaman.</p>
        </form>
      </details>
    </main>
  );
}
