"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { passDaily, reviewWord } from "@/app/actions";
import type { W } from "@/lib/rus";

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
function say(t: string) {
  try {
    const u = new SpeechSynthesisUtterance(t.replace(/\?/g, ""));
    u.lang = "ru-RU";
    u.rate = 0.85;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch {}
}

type Q = { w: W; rev: boolean; opts: W[] };
function makeQ(w: W, pool: W[], rev: boolean): Q {
  const others = shuffle(pool.filter((x) => x.id !== w.id && x.uz !== w.uz && x.ru !== w.ru)).slice(0, 3);
  return { w, rev, opts: shuffle([w, ...others]) };
}

/** Bugungi 10 so'zni 100% topmaguncha ilovaning boshqa qismlari ochilmaydi */
export default function DailyGate({ words, pool }: { words: W[]; pool: W[] }) {
  const all = pool.length >= 4 ? pool : words;
  const [queue, setQueue] = useState<Q[]>(() => shuffle(words).map((w, i) => makeQ(w, all, i % 2 === 1)));
  const [solved, setSolved] = useState<string[]>([]);
  const [firstTry, setFirstTry] = useState<Record<string, boolean>>({});
  const [mistakes, setMistakes] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [, start] = useTransition();
  const router = useRouter();
  const total = words.length;

  if (!started)
    return (
      <main className="wrap" style={{ minHeight: "100dvh", justifyContent: "center" }}>
        <div className="glass card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ fontSize: 13, fontWeight: 700, opacity: 0.85 }}>RUS TILI · BUGUNGI MAJBURIY MASHQ</div>
          <h1 className="h1" style={{ fontSize: 26 }}>Avval {total} ta soʻz, keyin Baxti</h1>
          <p className="mu" style={{ margin: 0, lineHeight: 1.55 }}>Hamma {total} ta soʻzni toʻgʻri topganingizdan keyin ilova ochiladi. Xato topilgan soʻz oxirida yana chiqadi.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {words.map((w) => (
              <button key={w.id} type="button" onClick={() => say(w.ru)} className="chip" style={{ fontSize: 13, padding: "6px 10px" }}>{w.ru} — {w.uz}</button>
            ))}
          </div>
          <p className="small mu" style={{ margin: 0 }}>Soʻzni bossangiz talaffuzini eshitasiz. Koʻrib chiqing, keyin boshlang.</p>
          <button className="btn" onClick={() => setStarted(true)}>Boshlash</button>
        </div>
      </main>
    );

  const q = queue[0];
  if (!q) {
    return (
      <main className="wrap" style={{ minHeight: "100dvh", justifyContent: "center" }}>
        <div className="glass card" style={{ padding: 28, textAlign: "center" }}>
          <div style={{ fontSize: 46 }}>🎉</div>
          <h1 className="h1" style={{ fontSize: 26 }}>100% — barakalla!</h1>
          <p className="mu">{total} ta soʻzning hammasi topildi{mistakes ? `, yoʻl-yoʻlakay ${mistakes} ta xato tuzatildi` : ", birorta ham xatosiz"}.</p>
          <button className="btn" onClick={() => start(async () => { await passDaily(mistakes); router.refresh(); })}>Baxti'ga oʻtish</button>
        </div>
      </main>
    );
  }

  const pick = (o: W) => {
    if (picked) return;
    const ok = o.id === q.w.id;
    setPicked(o.id);
    if (!(q.w.id in firstTry)) {
      setFirstTry((f) => ({ ...f, [q.w.id]: ok }));
      start(() => reviewWord(q.w.id, ok));
    }
    if (!ok) setMistakes((m) => m + 1);
    setTimeout(() => {
      setPicked(null);
      if (ok) {
        setSolved((s) => [...s, q.w.id]);
        setQueue((qq) => qq.slice(1));
      } else {
        setQueue((qq) => [...qq.slice(1), makeQ(q.w, all, !q.rev)]);
      }
    }, ok ? 650 : 1600);
  };

  return (
    <main className="wrap">
      <div className="between">
        <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.5 }}>BUGUNGI {total} SOʻZ</span>
        <span className="sub">{solved.length}/{total} · xato: {mistakes}</span>
      </div>
      <div className="bar" style={{ height: 8 }}><i style={{ width: `${(solved.length / total) * 100}%` }} /></div>
      <div className="glass card" style={{ textAlign: "center", padding: "34px 18px" }}>
        <div className="sub" style={{ marginBottom: 10 }}>{q.rev ? "Ruschasini toping" : "Tarjimasini toping"}</div>
        <button type="button" onClick={() => !q.rev && say(q.w.ru)} style={{ fontSize: 32, fontWeight: 800 }}>{q.rev ? q.w.uz : q.w.ru}</button>
        {!q.rev && <div className="small mu" style={{ marginTop: 6 }}>🔊 bosib eshiting</div>}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {q.opts.map((o) => {
          const right = picked && o.id === q.w.id;
          const wrong = picked === o.id && o.id !== q.w.id;
          return (
            <button key={o.id} onClick={() => pick(o)} style={{ minHeight: 58, borderRadius: 18, padding: "0 18px", fontSize: 17, fontWeight: 700, textAlign: "left", background: right ? "#BBF7D0" : wrong ? "#FECACA" : "rgba(255,255,255,0.15)", color: right ? "#065F46" : wrong ? "#991B1B" : "#fff", border: "1px solid rgba(255,255,255,0.24)" }}>
              {q.rev ? o.ru : o.uz}
            </button>
          );
        })}
      </div>
      {picked && picked !== q.w.id && <div className="err" style={{ textAlign: "center" }}>Toʻgʻrisi: <b>{q.w.ru} — {q.w.uz}</b>. Bu soʻz oxirida yana chiqadi.</div>}
    </main>
  );
}
