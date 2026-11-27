import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { todayStr } from "@/lib/time";
import { Header } from "@/components/ui";
import ExamQuiz, { type Q } from "@/components/ExamQuiz";
import { addQuestion, deleteQuestion, setCorrect, setExamDate } from "../../../actions";
import Icon from "@/components/Icon";

export default async function Fan({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string }> }) {
  const uid = await getUserId();
  if (!uid) return null;
  const { id } = await params;
  const { v } = await searchParams;
  const [s] = await sql<{ id: string; name: string; exam_date: string | null }>`SELECT id::text, name, to_char(exam_date,'YYYY-MM-DD') AS exam_date FROM exam_subjects WHERE id = ${Number(id) || 0} AND user_id = ${uid}`;
  if (!s) notFound();
  const t = todayStr();
  const qs = await sql<Q>`SELECT q.id::text, q.q, q.options, q.correct, q.uncertain, q.wrong_opt, q.position,
      COALESCE(p.box, -1) AS box, to_char(p.next_review,'YYYY-MM-DD') AS next_review, COALESCE(p.correct,0) AS ok_n, COALESCE(p.wrong,0) AS bad_n
    FROM exam_questions q LEFT JOIN exam_progress p ON p.question_id = q.id AND p.user_id = ${uid}
    WHERE q.subject_id = ${s.id} ORDER BY q.position, q.id`;
  const usable = qs.filter((q) => q.correct >= 0);
  const unknown = qs.filter((q) => q.correct < 0);
  const learned = usable.filter((q) => q.box >= 3).length;
  const pct = usable.length ? Math.round((learned / usable.length) * 100) : 0;

  return (
    <main className="wrap">
      <Header title={s.name} sub={`${usable.length} ta savol · ${learned} yodlandi (${pct}%)`} back="/imtihon" />
      <div className="bar" style={{ height: 8 }}><i style={{ width: `${pct}%` }} /></div>

      <ExamQuiz questions={usable} today={t} />

      {unknown.length > 0 && (
        <section className="glass card">
          <h2 className="h2" style={{ marginBottom: 6 }}>❓ Javobi aniqlanmagan ({unknown.length})</h2>
          <p className="small mu" style={{ margin: "0 0 8px" }}>Bular mashqqa kirmaydi. Toʻgʻri javobni bilsangiz, belgilang.</p>
          {unknown.map((q) => (
            <form key={q.id} action={setCorrect} className="item" style={{ flexDirection: "column", gap: 6 }}>
              <input type="hidden" name="id" value={q.id} />
              <div style={{ fontWeight: 700 }}>{q.position}. {q.q}</div>
              {q.options.map((o, i) => (
                <label key={i} className="row" style={{ gap: 8, fontSize: 14 }}>
                  <input type="radio" name="correct" value={i} required /> {o}{q.wrong_opt === i ? <span className="chip" style={{ background: "#FECACA", color: "#991B1B" }}>xato chiqqan</span> : null}
                </label>
              ))}
              <button type="submit" className="pill" style={{ alignSelf: "flex-start" }}>Saqlash</button>
            </form>
          ))}
        </section>
      )}

      <details className="glass" style={{ borderRadius: 22 }} open={v === "list"}>
        <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontSize: 16, fontWeight: 800 }}>📋 Barcha savollar va javoblar</span><span className="sub">{qs.length}</span></summary>
        <div style={{ padding: "0 16px 12px" }}>
          {usable.map((q) => (
            <div key={q.id} className="item" style={{ flexDirection: "column", gap: 4 }}>
              <div className="between" style={{ alignItems: "flex-start" }}>
                <span style={{ fontWeight: 700, fontSize: 14 }}>{q.position}. {q.q}</span>
                <form action={deleteQuestion}><input type="hidden" name="id" value={q.id} /><button type="submit" aria-label="Oʻchirish" style={{ opacity: 0.4, padding: 4 }}><Icon name="trash" size={14} /></button></form>
              </div>
              <span style={{ fontSize: 14, background: "rgba(255,255,255,0.9)", color: "#065F46", borderRadius: 10, padding: "6px 10px", fontWeight: 700 }}>✓ {q.options[q.correct]}{q.uncertain ? " (aniq emas)" : ""}</span>
              {q.ok_n + q.bad_n > 0 && <span className="small mu">{q.ok_n} toʻgʻri · {q.bad_n} xato</span>}
            </div>
          ))}
        </div>
      </details>

      <details className="white" style={{ borderRadius: 24 }}>
        <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontSize: 16, fontWeight: 800 }}>＋ Savol qoʻshish</span></summary>
        <form action={addQuestion} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          <input type="hidden" name="subject_id" value={s.id} />
          <textarea name="q" required rows={3} placeholder="Savol matni" className="field" />
          {[0, 1, 2, 3].map((i) => (
            <label key={i} className="row" style={{ gap: 8 }}>
              <input type="radio" name="correct" value={i} defaultChecked={i === 0} aria-label={`${i + 1}-variant toʻgʻri`} />
              <input name={`o${i}`} required={i < 2} placeholder={`${i + 1}-variant${i === 0 ? " (toʻgʻrisini chapdan belgilang)" : ""}`} className="field" />
            </label>
          ))}
          <label className="row" style={{ gap: 8, fontSize: 14, color: "var(--ink-mu)", fontWeight: 600 }}><input type="checkbox" name="uncertain" /> Javob aniq emas</label>
          <button type="submit" className="btn" style={{ background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>Qoʻshish</button>
        </form>
      </details>

      <form action={setExamDate} className="glass row" style={{ borderRadius: 18, padding: "10px 14px", gap: 10 }}>
        <input type="hidden" name="id" value={s.id} />
        <span style={{ fontWeight: 700, flex: 1 }}>📅 Imtihon sanasi</span>
        <input type="date" name="exam_date" defaultValue={s.exam_date ?? ""} className="field" style={{ width: 160, height: 42 }} />
        <button type="submit" className="pill">OK</button>
      </form>
    </main>
  );
}
