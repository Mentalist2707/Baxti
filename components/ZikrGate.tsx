"use client";
import { useCallback, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Zikr } from "@/lib/zikr";
import Tasbeh from "./Tasbeh";

/** Soatlik majburiy zikr: shu soatda jami `need` marta aytilmaguncha ilova ochilmaydi */
export default function ZikrGate({ list, need, already, hourLabel }: { list: Zikr[]; need: number; already: number; hourLabel: string }) {
  const [session, setSession] = useState(0);
  const [pending, start] = useTransition();
  const flushRef = useRef<(() => Promise<void>) | null>(null);
  const router = useRouter();
  const onDelta = useCallback((d: number) => setSession((x) => x + d), []);
  const total = Math.max(0, already + session);
  const ok = total >= need;

  const go = () =>
    start(async () => {
      await flushRef.current?.();
      router.refresh();
    });

  return (
    <main className="wrap">
      <div className="between">
        <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.5 }}>SOAT {hourLabel} ZIKRI</span>
        <span className="sub">{Math.min(total, need)} / {need}</span>
      </div>
      <div className="bar" style={{ height: 8 }}><i style={{ width: `${Math.min(1, total / need) * 100}%` }} /></div>
      {!ok && <p className="small mu" style={{ margin: 0 }}>Har soatda {need} marta zikr aytilgach Baxti ochiladi. Istalgan zikrni tanlab, doirani bosib sanang.</p>}
      {ok && <button className="btn" onClick={go} disabled={pending}>{pending ? "Saqlanmoqda…" : "🎉 Baxti'ga oʻtish"}</button>}
      <Tasbeh list={list} onDelta={onDelta} flushRef={flushRef} />
    </main>
  );
}
