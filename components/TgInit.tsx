"use client";
import { useEffect } from "react";

/** Telegram ichida ochilganda ekranni to'liq ochadi va ranglarni moslaydi */
export default function TgInit() {
  useEffect(() => {
    const wa = window.Telegram?.WebApp;
    if (!wa || !wa.initData) return;
    try {
      wa.ready();
      wa.expand();
      const dk = document.documentElement.classList.contains("dark");
      wa.setHeaderColor?.(dk ? "#120b1f" : "#3b0764");
      wa.setBackgroundColor?.(dk ? "#120b1f" : "#3b0764");
    } catch {}
  }, []);
  return null;
}
