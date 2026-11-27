"use client";
import { useEffect, useRef, useState } from "react";
import { addZikrCount } from "@/app/actions";
import type { Zikr } from "@/lib/zikr";

/**
 * Tasbeh: katta doirani bosib sanaysiz. Sonlar serverga 0.7 soniyada bir to'plab yuboriladi.
 * onDelta — har bosishda (+1 / -1) chaqiriladi; flushRef — kutilayotganlarni darhol yuborish uchun.
 */
export default function Tasbeh({ list, onDelta, flushRef }: { list: Zikr[]; onDelta?: (d: number) => void; flushRef?: { current: (() => Promise<void>) | null } }) {
  const [counts, setCounts] = useState<Record<string, number>>(() => Object.fromEntries(list.map((z) => [z.id, z.count])));
  const firstOpen = list.findIndex((z) => z.count < z.target);
  const [idx, setIdx] = useState(firstOpen === -1 ? 0 : firstOpen);
  const pending = useRef<Record<string, number>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const z = list[idx];

  const flush = async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const p = pending.current;
    pending.current = {};
    await Promise.all(Object.entries(p).filter(([, d]) => d).map(([id, d]) => addZikrCount(id, d).catch(() => {})));
  };
  useEffect(() => {
    if (flushRef) flushRef.current = flush;
    const onHide = () => { flush(); };
    document.addEventListener("visibilitychange", onHide);
    return () => { document.removeEventListener("visibilitychange", onHide); flush(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const change = (id: string, d: number) => {
    pending.current[id] = (pending.current[id] ?? 0) + d;
    onDelta?.(d);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
  };

  if (!z) return <div className="glass card empty">Zikr yoʻq. Pastdan qoʻshing.</div>;
  const n = counts[z.id] ?? 0;
  const pct = Math.min(1, n / z.target);
  const done = n >= z.target;

  const tap = () => {
    const v = n + 1;
    setCounts((c) => ({ ...c, [z.id]: v }));
    change(z.id, 1);
    try { navigator.vibrate?.(v === z.target ? [60, 60, 120] : 12); } catch {}
    if (v === z.target) {
      const next = list.findIndex((x, i) => i > idx && (counts[x.id] ?? 0) < x.target);
      if (next !== -1) setTimeout(() => setIdx(next), 900);
    }
  };
  const minus = () => {
    if (n <= 0) return;
    setCounts((c) => ({ ...c, [z.id]: n - 1 }));
    change(z.id, -1);
  };
  const R = 118, C = 2 * Math.PI * R;

  return (
    <>
      <div className="chips">
        {list.map((x, i) => {
          const c = counts[x.id] ?? 0;
          return (
            <button key={x.id} onClick={() => setIdx(i)} className={"pill" + (i === idx ? " on" : "")} style={{ gap: 6 }}>
              {c >= x.target ? "✓ " : ""}{x.tr.split(" ")[0]} <span style={{ opacity: 0.7, fontSize: 12 }}>{c}/{x.target}</span>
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
          <span className="mu" style={{ fontSize: 11, marginTop: 2 }}>bugun</span>
        </span>
      </button>

      <div className="between">
        <button type="button" onClick={minus} className="pill">−1</button>
        <span className="sub">Doirani bosib sanang</span>
        <span style={{ width: 52 }} />
      </div>
    </>
  );
}
