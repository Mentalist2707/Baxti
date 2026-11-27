"use client";
import { useMemo, useState, useTransition } from "react";
import { answerQuestion } from "@/app/actions";

export type Q = { id: string; q: string; options: string[]; correct: number; uncertain: boolean; wrong_opt: number | null; position: number; box: number; next_review: string | null; ok_n: number; bad_n: number };

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

type Mode = "bugun" | "test" | "xato";

/** Imtihon mashqi: bugungi 10 savol (takrorlash tizimi), 20 savollik test, xatolar ustida ishlash */
export default function ExamQuiz({ questions, today }: { questions: Q[]; today: string }) {
  const daily = useMemo(() => {
    const due = questions.filter((q) => q.box >= 0 && q.next_review && q.next_review <= today);
    const fresh = questions.filter((q) => q.box < 0);
    return [...shuffle(due), ...fresh].slice(0, 10);
  }, [questions, today]);
  const wrongs = useMemo(() => questions.filter((q) => q.bad_n > 0).sort((a, b) => b.bad_n - a.bad_n), [questions]);
  const [mode, setMode] = useState<Mode | null>(null);
  const [set, setSet] = useState<Q[]>([]);

  const start = (m: Mode) => {
    setMode(m);
    setSet(m === "bugun" ? daily : m === "test" ? shuffle(questions).slice(0, 20) : shuffle(wrongs).slice(0, 15));
  };

  if (!mode)
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <button onClick={() => start("bugun")} disabled={!daily.length} className="white row" style={{ borderRadius: 22, padding: "16px 18px", gap: 14, textAlign: "left", opacity: daily.length ? 1 : 0.6 }}>
          <span style={{ fontSize: 26 }}>📝</span>
          <span style={{ flex: 1 }}>
            <span style={{ display: "block", fontSize: 17, fontWeight: 800, color: "#4C1D95" }}>Bugungi mashq</span>
            <span style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--ink-mu)" }}>{daily.length ? `${daily.length} ta savol · takrorlash + yangi` : "Bugungi mashq tugagan ✓ — ertaga davom etamiz"}</span>
          </span>
          <span style={{ fontWeight: 800, color: "#7E22CE" }}>→</span>
        </button>
        <div className="grid2">
          <button onClick={() => start("test")} className="glass card" style={{ textAlign: "left" }}>
            <div style={{ fontSize: 22 }}>🎯</div>
            <div style={{ fontWeight: 800, marginTop: 4 }}>Sinov testi</div>
            <div className="small mu">20 ta tasodifiy savol</div>
          </button>
          <button onClick={() => start("xato")} disabled={!wrongs.length} className="glass card" style={{ textAlign: "left", opacity: wrongs.length ? 1 : 0.6 }}>
            <div style={{ fontSize: 22 }}>🔁</div>
            <div style={{ fontWeight: 800, marginTop: 4 }}>Xatolarim</div>
            <div className="small mu">{wrongs.length ? `${wrongs.length} ta savol` : "Hali xato yoʻq"}</div>
          </button>
        </div>
      </div>
    );

  return <Run key={mode + set.length} set={set} retryWrong={mode !== "test"} onExit={() => setMode(null)} title={mode === "bugun" ? "Bugungi mashq" : mode === "test" ? "Sinov testi" : "Xatolar ustida"} />;
}

function Run({ set, retryWrong, onExit, title }: { set: Q[]; retryWrong: boolean; onExit: () => void; title: string }) {
  const prep = (q: Q) => ({ q, order: shuffle(q.options.map((_, i) => i)) });
  const [queue, setQueue] = useState(() => set.map(prep));
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [first, setFirst] = useState<Record<string, boolean>>({});
  const [mistakes, setMistakes] = useState<Q[]>([]);
  const [, start] = useTransition();
  const doneN = set.length - queue.length;
  const cur = queue[0];

  if (!cur) {
    const firstOk = Object.values(first).filter(Boolean).length;
    return (
      <div className="glass card" style={{ textAlign: "center", padding: 26 }}>
        <div style={{ fontSize: 42 }}>{firstOk === set.length ? "🏆" : "✅"}</div>
        <div style={{ fontSize: 22, fontWeight: 800 }}>{firstOk}/{set.length} birinchi urinishda</div>
        <p className="mu">{title} tugadi.</p>
        {mistakes.length > 0 && (
          <div style={{ textAlign: "left", marginTop: 10 }}>
            <div className="sub" style={{ marginBottom: 6 }}>Xato qilinganlar:</div>
            {mistakes.map((q) => (
              <div key={q.id} style={{ padding: "8px 0", borderTop: "1px solid rgba(255,255,255,0.14)", fontSize: 14 }}>
                <div style={{ fontWeight: 700 }}>{q.q}</div>
                <div style={{ color: "#BBF7D0", fontWeight: 700, marginTop: 3 }}>✓ {q.options[q.correct]}</div>
              </div>
            ))}
          </div>
        )}
        <button className="btn" style={{ marginTop: 14 }} onClick={onExit}>Yopish</button>
      </div>
    );
  }

  const q = cur.q;
  const pick = (i: number) => {
    if (picked != null) return;
    const ok = i === q.correct;
    setPicked(i);
    if (!(q.id in first)) {
      setFirst((f) => ({ ...f, [q.id]: ok }));
      start(() => answerQuestion(q.id, ok));
      if (ok) setScore((s) => s + 1);
      else setMistakes((m) => [...m, q]);
    }
  };
  const next = () => {
    const ok = picked === q.correct;
    setPicked(null);
    setQueue((qq) => (ok || !retryWrong ? qq.slice(1) : [...qq.slice(1), prep(q)]));
  };

  return (
    <>
      <div className="between">
        <button className="sub" onClick={onExit}>← {title}</button>
        <span className="sub">{Math.min(doneN + 1, set.length)}/{set.length} · ✓ {score}</span>
      </div>
      <div className="bar"><i style={{ width: `${(doneN / set.length) * 100}%` }} /></div>
      <div className="glass card" style={{ padding: "20px 18px" }}>
        <div className="small mu" style={{ marginBottom: 6 }}>{q.position}-savol{q.uncertain ? " · javob aniq emas" : ""}</div>
        <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.45 }}>{q.q}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {cur.order.map((i) => {
          const right = picked != null && i === q.correct;
          const wrong = picked === i && i !== q.correct;
          return (
            <button key={i} onClick={() => pick(i)} style={{ minHeight: 54, borderRadius: 16, padding: "10px 16px", fontSize: 15, fontWeight: 600, textAlign: "left", lineHeight: 1.35, background: right ? "#BBF7D0" : wrong ? "#FECACA" : "rgba(255,255,255,0.15)", color: right ? "#065F46" : wrong ? "#991B1B" : "#fff", border: "1px solid rgba(255,255,255,0.24)" }}>
              {q.options[i]}
            </button>
          );
        })}
      </div>
      {picked != null && (
        <button className="btn" onClick={next}>{picked === q.correct ? "Keyingisi →" : retryWrong ? "Tushundim — oxirida yana chiqadi →" : "Keyingisi →"}</button>
      )}
    </>
  );
}
