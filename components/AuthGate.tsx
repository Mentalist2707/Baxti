"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

declare global {
  interface Window {
    Telegram?: { WebApp?: { initData: string; ready: () => void; expand: () => void; setHeaderColor?: (c: string) => void; setBackgroundColor?: (c: string) => void } };
  }
}

/** Kirmagan foydalanuvchi uchun: Telegram ichida avtomatik kiradi, brauzerda Login tugmasi chiqadi */
export default function AuthGate({ botUsername }: { botUsername: string }) {
  const [state, setState] = useState<"checking" | "browser" | "error">("checking");
  const [msg, setMsg] = useState("");
  const router = useRouter();

  useEffect(() => {
    const wa = window.Telegram?.WebApp;
    if (wa && wa.initData) {
      wa.ready();
      wa.expand();
      fetch("/api/auth/telegram", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ initData: wa.initData }) })
        .then(async (r) => {
          if (r.ok) router.refresh();
          else {
            setMsg((await r.json().catch(() => ({}))).error || "Kirib boʻlmadi");
            setState("error");
          }
        })
        .catch(() => {
          setMsg("Internet bilan muammo");
          setState("error");
        });
    } else {
      setState("browser");
    }
  }, [router]);

  useEffect(() => {
    if (state !== "browser" || !botUsername) return;
    const box = document.getElementById("tg-login");
    if (!box || box.childElementCount) return;
    const s = document.createElement("script");
    s.src = "https://telegram.org/js/telegram-widget.js?22";
    s.async = true;
    s.setAttribute("data-telegram-login", botUsername);
    s.setAttribute("data-size", "large");
    s.setAttribute("data-radius", "14");
    s.setAttribute("data-auth-url", "/api/auth/widget");
    s.setAttribute("data-request-access", "write");
    box.appendChild(s);
  }, [state, botUsername]);

  return (
    <main className="wrap" style={{ minHeight: "100dvh", justifyContent: "center" }}>
      <div className="glass card" style={{ padding: 28, display: "flex", flexDirection: "column", gap: 16 }}>
        <h1 className="h1">Baxti</h1>
        <p className="mu" style={{ margin: 0, lineHeight: 1.55 }}>
          Vazifalar, eslatmalar, odatlar, maqsadlar va hamyon — bir joyda. Telegram'da yozganingiz kompyuterda ham chiqadi.
        </p>
        {state === "checking" && <p className="sub">Kirilmoqda…</p>}
        {state === "error" && <p className="err">{msg}</p>}
        {state === "browser" && (
          <>
            <div id="tg-login" style={{ minHeight: 48 }} />
            <p className="sub" style={{ margin: 0 }}>
              Parol kerak emas. Telegram orqali bir bosishda kirasiz. Yoki Telegram'da{" "}
              <a href={`https://t.me/${botUsername}`} style={{ textDecoration: "underline" }}>@{botUsername}</a> botini oching.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
