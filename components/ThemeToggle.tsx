"use client";
import { useState } from "react";

const NEXT: Record<string, string> = { auto: "light", light: "dark", dark: "auto" };
const ICON: Record<string, string> = { auto: "🌗", light: "☀️", dark: "🌙" };
const LABEL: Record<string, string> = { auto: "Avto (19:00–06:00 tungi)", light: "Kunduzgi rejim", dark: "Tungi rejim" };

function isNight() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Tashkent" }).format(new Date()));
  return h >= 19 || h < 6;
}

/** Kunduzgi / tungi / avto rejim almashtirgich */
export default function ThemeToggle({ mode: initial }: { mode: string }) {
  const [mode, setMode] = useState(ICON[initial] ? initial : "auto");
  const [tip, setTip] = useState<string | null>(null);
  const click = () => {
    const m = NEXT[mode];
    setMode(m);
    document.cookie = `baxti_theme=${m}; path=/; max-age=31536000; SameSite=None; Secure`;
    const dark = m === "dark" || (m === "auto" && isNight());
    document.documentElement.classList.toggle("dark", dark);
    try {
      const wa = (window as unknown as { Telegram?: { WebApp?: { setHeaderColor?: (c: string) => void; setBackgroundColor?: (c: string) => void } } }).Telegram?.WebApp;
      wa?.setHeaderColor?.(dark ? "#120b1f" : "#3b0764");
      wa?.setBackgroundColor?.(dark ? "#120b1f" : "#3b0764");
    } catch {}
    setTip(LABEL[m]);
    setTimeout(() => setTip(null), 1600);
  };
  return (
    <span style={{ position: "relative" }}>
      <button onClick={click} aria-label={LABEL[mode]} title={LABEL[mode]} className="iconbtn glass" style={{ fontSize: 19 }}>{ICON[mode]}</button>
      {tip && <span className="chip" style={{ position: "absolute", top: 50, right: 0, background: "#fff", color: "#4C1D95", zIndex: 30, fontSize: 12 }}>{tip}</span>}
    </span>
  );
}
