import { NextResponse } from "next/server";
import { appUrl, tg } from "@/lib/telegram";

/** Bir marta chaqiriladi: webhook, buyruqlar va menyu tugmasini o'rnatadi. ?key=CRON_SECRET */
export async function GET(req: Request) {
  if (new URL(req.url).searchParams.get("key") !== process.env.CRON_SECRET) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const url = appUrl();
  const out: Record<string, unknown> = {};
  out.webhook = await tg("setWebhook", { url: `${url}/api/bot`, secret_token: process.env.WEBHOOK_SECRET, allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
  out.commands = await tg("setMyCommands", { commands: [{ command: "start", description: "Baxti'ni ochish" }] });
  out.menu = await tg("setChatMenuButton", { menu_button: { type: "web_app", text: "Baxti", web_app: { url } } });
  out.description = await tg("setMyShortDescription", { short_description: "Vazifalar, eslatmalar, odatlar, maqsadlar va hamyon — bir joyda." }).catch((e) => String(e));
  out.me = await tg("getMe", {});
  return NextResponse.json({ ok: true, ...out });
}
