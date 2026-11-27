"use client";
import { useCallback, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setZikrCount } from "@/app/actions";
import type { Zikr } from "@/lib/zikr";
import Tasbeh from "./Tasbeh";

/** Kunlik majburiy zikr: jami `need` marta aytilmaguncha ilova ochilmaydi */
export default function ZikrGate({ list, need }: { list: Zikr[]; need: number }) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [pending, start] = useTransition();
  const router = useRouter();
  const onChange = useCallback((c: Record<string, number>) => setCounts(c), []);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const ok = total >= need;

  const go = () =>
    start(async () => {
      await Promise.all(Object.entries(counts).map(([id, n]) => setZikrCount(id, n)));
      router.refresh();
    });

  return (
    <main className="wrap">
      <div className="between">
        <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.5 }}>BUGUNGI ZIKR</span>
        <span className="sub">{Math.min(total, need)} / {need}</span>
      </div>
      <div className="bar" style={{ height: 8 }}><i style={{ width: `${Math.min(1, total / need) * 100}%` }} /></div>
      {!ok && <p className="small mu" style={{ margin: 0 }}>Bugun jami {need} marta zikr aytilgach Baxti ochiladi. Istalgan zikrni tanlab, doirani bosib sanang.</p>}
      {ok && (
        <button className="btn" onClick={go} disabled={pending}>{pending ? "Saqlanmoqda…" : "🎉 Baxti'ga oʻtish"}</button>
      )}
      <Tasbeh list={list} onChange={onChange} />
    </main>
  );
}
