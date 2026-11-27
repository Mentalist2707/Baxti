const API = () => `https://api.telegram.org/bot${process.env.BOT_TOKEN}`;

export async function tg<T = unknown>(method: string, body: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${API()}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const j = await r.json();
  if (!j.ok) throw new Error(`Telegram ${method}: ${j.description}`);
  return j.result as T;
}

export function appUrl(): string {
  return (process.env.APP_URL || "").replace(/\/$/, "");
}

let _me: { username: string } | null = null;
export async function botUsername(): Promise<string> {
  if (!_me) _me = await tg<{ username: string }>("getMe", {});
  return _me.username;
}

export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export const openAppButton = (text = "Baxti'ni ochish") => ({ text, web_app: { url: appUrl() } });
