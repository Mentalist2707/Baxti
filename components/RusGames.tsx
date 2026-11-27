"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reviewWord, addWord, deleteWord } from "@/app/actions";
import Icon from "./Icon";

export type Word = { id: string; ru: string; uz: string; level: number; box: number; next_review: string };

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

function say(text: string) {
  try {
    const u = new SpeechSynthesisUtterance(text.replace(/\?/g, ""));
    u.lang = "ru-RU";
    u.rate = 0.85;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {}
}

function SpeakBtn({ text }: { text: string }) {
  return (
    <button type="button" aria-label="Eshitish" onClick={(e) => { e.stopPropagation(); say(text); }} className="iconbtn" style={{ width: 40, height: 40, borderRadius: 13, background: "rgba(255,255,255,0.2)" }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11" /></svg>
    </button>
  );
}

type Mode = "takror" | "test" | "juft" | "royxat";

export default function RusGames({ words, today }: { words: Word[]; today: string }) {
  const due = useMemo(() => words.filter((w) => w.next_review <= today), [words, today]);
  const [mode, setMode] = useState<Mode>("takror");
  const tabs: [Mode, string][] = [["takror", `Takror${due.length ? " · " + due.length : ""}`], ["test", "Test"], ["juft", "Juftlash"], ["royxat", "Roʻyxat"]];
  return (
    <>
      <div className="seg glass" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
        {tabs.map(([k, l]) => (
          <a key={k} href="#" onClick={(e) => { e.preventDefault(); setMode(k); }} className={mode === k ? "on" : ""} style={{ fontSize: 13 }}>{l}</a>
        ))}
      </div>
      {mode === "takror" && <Review words={words} due={due} />}
      {mode === "test" && <Test words={words} />}
      {mode === "juft" && <Match words={words} />}
      {mode === "royxat" && <List words={words} />}
    </>
  );
}

/* ---------- 1. Kartochkalar (takrorlash) ---------- */
function Review({ words, due }: { words: Word[]; due: Word[] }) {
  const [queue, setQueue] = useState<Word[]>(() => shuffle(due));
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(0);
  const [, start] = useTransition();
  const router = useRouter();
  const cur = queue[0];

  if (!cur)
    return (
      <div className="glass card" style={{ textAlign: "center", padding: 28 }}>
        <div style={{ fontSize: 42 }}>🎉</div>
        <div style={{ fontSize: 18, fontWeight: 800, marginTop: 6 }}>{done ? `${done} ta soʻz takrorlandi!` : "Bugungi takrorlash tugagan"}</div>
        <p className="mu" style={{ margin: "8px 0 16px" }}>Keyingi takrorlash vaqti kelganda shu yerda chiqadi. Hozir Test yoki Juftlash oʻynab koʻring.</p>
        <button className="btn" onClick={() => { setQueue(shuffle(words).slice(0, 10)); setDone(0); }}>Baribir 10 ta soʻzni mashq qilish</button>
        {done > 0 && <button className="sub" style={{ marginTop: 12 }} onClick={() => router.refresh()}>Yangilash</button>}
      </div>
    );

  const answer = (ok: boolean) => {
    start(() => reviewWord(cur.id, ok));
    setShow(false);
    setDone((d) => d + (ok ? 1 : 0));
    setQueue((q) => (ok ? q.slice(1) : [...q.slice(1), cur]));
  };

  return (
    <>
      <div className="between sub"><span>Qoldi: {queue.length}</span><span>Bildim: {done}</span></div>
      <button type="button" onClick={() => setShow(true)} className="glass" style={{ borderRadius: 28, minHeight: 260, padding: 24, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, width: "100%" }}>
        <div className="row" style={{ gap: 10 }}>
          <span style={{ fontSize: 34, fontWeight: 800 }}>{cur.ru}</span>
          <SpeakBtn text={cur.ru} />
        </div>
        {show ? (
          <span style={{ fontSize: 22, fontWeight: 700, background: "#fff", color: "#7E22CE", borderRadius: 14, padding: "8px 16px" }}>{cur.uz}</span>
        ) : (
          <span className="mu" style={{ fontSize: 14 }}>Tarjimani koʻrish uchun bosing</span>
        )}
      </button>
      <div className="grid2">
        <button className="btn" onClick={() => answer(false)} style={{ background: "rgba(255,255,255,0.18)", color: "#fff" }}>Bilmadim</button>
        <button className="btn" onClick={() => answer(true)}>Bildim ✓</button>
      </div>
    </>
  );
}

/* ---------- 2. Test: 4 ta variant ---------- */
function makeQuestions(words: Word[]) {
  return shuffle(words).slice(0, 10).map((w, i) => {
    const rev = i % 2 === 1; // har ikkinchi savol: o'zbekchadan ruschaga
    const others = shuffle(words.filter((x) => x.id !== w.id)).slice(0, 3);
    const opts = shuffle([w, ...others]);
    return { w, rev, opts };
  });
}
function Test({ words }: { words: Word[] }) {
  const [qs, setQs] = useState(() => makeQuestions(words));
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [, start] = useTransition();
  if (words.length < 4) return <div className="glass card empty">Test uchun kamida 4 ta soʻz kerak.</div>;
  if (i >= qs.length)
    return (
      <div className="glass card" style={{ textAlign: "center", padding: 28 }}>
        <div style={{ fontSize: 40, fontWeight: 800 }}>{score}/{qs.length}</div>
        <p className="mu">{score === qs.length ? "Aʼlo! Hammasi toʻgʻri 🎉" : score >= 7 ? "Yaxshi natija! 👍" : "Yana bir marta urinib koʻring 💪"}</p>
        <button className="btn" onClick={() => { setQs(makeQuestions(words)); setI(0); setScore(0); setPicked(null); }}>Qayta oʻynash</button>
      </div>
    );
  const q = qs[i];
  const pick = (o: Word) => {
    if (picked) return;
    const ok = o.id === q.w.id;
    setPicked(o.id);
    if (ok) setScore((s) => s + 1);
    start(() => reviewWord(q.w.id, ok));
    setTimeout(() => { setI((x) => x + 1); setPicked(null); }, ok ? 700 : 1500);
  };
  return (
    <>
      <div className="between sub"><span>{i + 1} / {qs.length}</span><span>Toʻgʻri: {score}</span></div>
      <div className="bar"><i style={{ width: `${(i / qs.length) * 100}%` }} /></div>
      <div className="glass card" style={{ textAlign: "center", padding: "28px 18px" }}>
        <div className="sub" style={{ marginBottom: 8 }}>{q.rev ? "Ruschasini toping" : "Tarjimasini toping"}</div>
        <div className="row" style={{ justifyContent: "center", gap: 10 }}>
          <span style={{ fontSize: 30, fontWeight: 800 }}>{q.rev ? q.w.uz : q.w.ru}</span>
          {!q.rev && <SpeakBtn text={q.w.ru} />}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {q.opts.map((o) => {
          const isRight = picked && o.id === q.w.id;
          const isWrong = picked === o.id && o.id !== q.w.id;
          return (
            <button key={o.id} onClick={() => pick(o)} style={{ minHeight: 56, borderRadius: 18, padding: "0 18px", fontSize: 17, fontWeight: 700, textAlign: "left", background: isRight ? "#BBF7D0" : isWrong ? "#FECACA" : "rgba(255,255,255,0.15)", color: isRight ? "#065F46" : isWrong ? "#991B1B" : "#fff", border: "1px solid rgba(255,255,255,0.24)" }}>
              {q.rev ? o.ru : o.uz}
            </button>
          );
        })}
      </div>
    </>
  );
}

/* ---------- 3. Juftlash ---------- */
function Match({ words }: { words: Word[] }) {
  const [round, setRound] = useState(0);
  const pairs = useMemo(() => shuffle(words).slice(0, 5), [words, round]);
  const left = useMemo(() => shuffle(pairs), [pairs]);
  const right = useMemo(() => shuffle(pairs), [pairs]);
  const [selL, setSelL] = useState<string | null>(null);
  const [selR, setSelR] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [bad, setBad] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [t0, setT0] = useState(() => Date.now());
  const [sec, setSec] = useState(0);

  useEffect(() => {
    if (!selL || !selR) return;
    if (selL === selR) {
      setDone((d) => [...d, selL]);
      setSelL(null);
      setSelR(null);
    } else {
      setBad(selL + "|" + selR);
      setMistakes((m) => m + 1);
      const tm = setTimeout(() => { setBad(null); setSelL(null); setSelR(null); }, 600);
      return () => clearTimeout(tm);
    }
  }, [selL, selR]);
  const finished = pairs.length > 0 && done.length === pairs.length;
  useEffect(() => { if (finished) setSec(Math.round((Date.now() - t0) / 1000)); }, [finished, t0]);

  if (words.length < 3) return <div className="glass card empty">Juftlash uchun kamida 3 ta soʻz kerak.</div>;
  const restart = () => { setRound((r) => r + 1); setDone([]); setMistakes(0); setT0(Date.now()); setSelL(null); setSelR(null); };
  if (finished)
    return (
      <div className="glass card" style={{ textAlign: "center", padding: 28 }}>
        <div style={{ fontSize: 40 }}>⚡</div>
        <div style={{ fontSize: 20, fontWeight: 800 }}>{sec} soniya · {mistakes} xato</div>
        <p className="mu">{mistakes === 0 ? "Bitta ham xatosiz!" : "Tezroq va xatosiz qilib koʻring!"}</p>
        <button className="btn" onClick={restart}>Yana oʻynash</button>
      </div>
    );
  const cell = (id: string, side: "L" | "R", text: string) => {
    const isDone = done.includes(id);
    const sel = side === "L" ? selL === id : selR === id;
    const isBad = bad && (side === "L" ? bad.split("|")[0] === id : bad.split("|")[1] === id);
    return (
      <button key={side + id} disabled={isDone} onClick={() => { if (side === "L") { setSelL(id); if (!selR) say(text); } else setSelR(id); }}
        style={{ minHeight: 58, borderRadius: 16, padding: "6px 10px", fontSize: 15, fontWeight: 700, visibility: isDone ? "hidden" : "visible", background: isBad ? "#FECACA" : sel ? "#fff" : "rgba(255,255,255,0.15)", color: isBad ? "#991B1B" : sel ? "#7E22CE" : "#fff", border: "1px solid rgba(255,255,255,0.24)" }}>
        {text}
      </button>
    );
  };
  return (
    <>
      <div className="between sub"><span>Ruscha va oʻzbekchasini juftlang</span><span>{done.length}/{pairs.length}</span></div>
      <div className="grid2" style={{ gap: 8 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>{left.map((w) => cell(w.id, "L", w.ru))}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>{right.map((w) => cell(w.id, "R", w.uz))}</div>
      </div>
    </>
  );
}

/* ---------- 4. Ro'yxat ---------- */
function List({ words }: { words: Word[] }) {
  return (
    <>
      <section className="glass card" style={{ padding: "6px 16px" }}>
        {words.map((w) => (
          <div key={w.id} className="item" style={{ alignItems: "center" }}>
            <button type="button" onClick={() => say(w.ru)} aria-label="Eshitish" style={{ opacity: 0.8 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6" /></svg>
            </button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{w.ru}</div>
              <div className="small mu">{w.uz}</div>
            </div>
            <div style={{ display: "flex", gap: 3 }} aria-label={`Yodlash darajasi ${w.box}/6`}>
              {[1, 2, 3, 4, 5, 6].map((b) => <span key={b} style={{ width: 6, height: 14, borderRadius: 3, background: w.box >= b ? "#fff" : "rgba(255,255,255,0.25)" }} />)}
            </div>
            <form action={deleteWord}><input type="hidden" name="id" value={w.id} /><button type="submit" aria-label="Oʻchirish" style={{ opacity: 0.45, padding: 4 }}><Icon name="trash" size={15} /></button></form>
          </div>
        ))}
      </section>
      <details className="white" style={{ borderRadius: 24 }}>
        <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontSize: 16, fontWeight: 800 }}>＋ Oʻz soʻzimni qoʻshish</span></summary>
        <form action={addWord} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          <input name="ru" required placeholder="Ruscha: например" className="field" lang="ru" />
          <input name="uz" required placeholder="Oʻzbekcha: masalan" className="field" />
          <button type="submit" className="btn" style={{ background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>Qoʻshish</button>
        </form>
      </details>
      <p className="small mu" style={{ textAlign: "center", margin: 0 }}>Oq chiziqlar — yodlash darajasi. 3 ta chiziqqa yetgan soʻz “yodlandi” hisoblanadi; joriy darajadagi hammasi yodlanganda keyingi 10 ta soʻz ochiladi.</p>
    </>
  );
}
