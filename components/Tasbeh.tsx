"use client";
import { useEffect, useRef, useState } from "react";
import { setZikrCount } from "@/app/actions";
import type { Zikr } from "@/lib/zikr";

/** Tasbeh: katta doirani bosib sanaysiz, maqsadga yetganda keyingi zikrga o'tadi */
export default function Tasbeh({ list, onChange }: { list: Zikr[]; onChange?: (counts: Record<string, number>) => void }) {
  const [counts, setCounts] = useState<Record<string, number>>(() => Object.fromEntries(list.map((z) => [z.id, z.count])));
  const firstOpen = list.findIndex((z) => z.count < z.target);
  const [idx, setIdx] = useState(firstOpen === -1 ? 0 : firstOpen);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const z = list[idx];

  const save = (id: string, n: number) => {
    clearTimeout(timers.current[id]);
    timers.current[id] = setTimeout(() => setZikrCount(id, n).catch(() => {}), 700);
  };
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);
  useEffect(() => { onChange?.(counts); }, [counts, onChange]);

  if (!z) return <div className="glass card empty">Zikr yoʻq. Pastdan qoʻshing.</div>;
  const n = counts[z.id] ?? 0;
  const pct = Math.min(1, n / z.target);
  const done = n >= z.target;

  const tap = () => {
    const v = n + 1;
    setCounts((c) => ({ ...c, [z.id]: v }));
    save(z.id, v);
    try { navigator.vibrate?.(v === z.target ? [60, 60, 120] : 12); } catch {}
    if (v === z.target) {
      const next = list.findIndex((x, i) => i > idx && (counts[x.id] ?? 0) < x.target);
      if (next !== -1) setTimeout(() => setIdx(next), 900);
    }
  };
  const minus = () => {
    const v = Math.max(0, n - 1);
    setCounts((c) => ({ ...c, [z.id]: v }));
    save(z.id, v);
  };
  const R = 118, C = 2 * Math.PI * R;

  return (
    <>
      <div className="chips">
        {list.map((x, i) => {
          const c = counts[x.id] ?? 0;
          const ok = c >= x.target;
          return (
            <button key={x.id} onClick={() => setIdx(i)} className={"pill" + (i === idx ? " on" : "")} style={{ gap: 6 }}>
              {ok ? "✓ " : ""}{x.tr.split(" ")[0]} <span style={{ opacity: 0.7, fontSize: 12 }}>{c}/{x.target}</span>
            </button>
          );
        })}
      </div>

      <div className="glass card" style={{ textAlign: "center", padding: "18px 16px" }}>
        {z.ar && <div dir="rtl" style={{ fontSize: 28, lineHeight: 1.6, fontWeight: 600 }}>{z.ar}</div>}
        <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4 }}>{z.tr}</div>
        {z.uz && <div className="small mu" style={{ marginTop: 2 }}>{z.uz}</div>}
      </div>

      <button type="button" onClick={tap} aria-label={`Sanash: ${n}`} style={{ position: "relative", width: 280, height: 280, margin: "0 auto", borderRadius: "50%", display: "block", touchAction: "manipulation", userSelect: "none" }}>
        <svg width="280" height="280" viewBox="0 0 280 280" aria-hidden="true" style={{ position: "absolute", inset: 0 }}>
          <circle cx="140" cy="140" r={R} fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.2)" strokeWidth="14" />
          <circle cx="140" cy="140" r={R} fill="none" stroke="#fff" strokeWidth="14" strokeLinecap="round" strokeDasharray={`${C * pct} ${C}`} transform="rotate(-90 140 140)" />
        </svg>
        <span style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%" }}>
          <span style={{ fontSize: 64, fontWeight: 800, lineHeight: 1 }}>{n}</span>
          <span className="mu" style={{ fontSize: 15, fontWeight: 700, marginTop: 6 }}>{done ? "✓ Bajarildi" : `/ ${z.target}`}</span>
        </span>
      </button>

      <div className="between">
        <button type="button" onClick={minus} className="pill">−1</button>
        <span className="sub">Doirani bosib sanang</span>
        <button type="button" onClick={() => { setCounts((c) => ({ ...c, [z.id]: 0 })); save(z.id, 0); }} className="pill">Nol</button>
      </div>
    </>
  );
}
