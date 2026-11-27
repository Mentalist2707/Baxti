# Baxti

Vazifalar, eslatmalar, yozuvlar, odatlar, maqsadlar, kundalik va hamyon — bir joyda. Telegram Mini App sifatida va brauzerda ishlaydi.

**Texnologiyalar:** Next.js 15 (App Router) · Neon Postgres · Vercel · Telegram Bot API

## Tuzilishi

| Papka | Nima bor |
|---|---|
| `app/(app)/` | Sahifalar: Bugun, Vazifalar, Eslatmalar, Oʻsish (odatlar), Maqsadlar, Kundalik, Hamyon, Yozuvlar, ＋ Qoʻshish |
| `app/actions.ts` | Barcha yozish amallari (server actions) |
| `app/api/auth/*` | Telegram orqali kirish (Mini App `initData` va Login Widget) |
| `app/api/bot` | Bot webhook: /start, xabar → vazifa, eslatma tugmalari |
| `app/api/cron` | Vaqti kelgan eslatmalar va yakshanba kungi haftalik xulosa |
| `app/api/setup` | Webhook va menyu tugmasini bir marta oʻrnatish |
| `neon-tick/` | Har daqiqada `/api/cron` ni chaqiradigan Neon Function |

## Muhit oʻzgaruvchilari

`.env.example` ga qarang: `DATABASE_URL`, `BOT_TOKEN`, `SESSION_SECRET`, `CRON_SECRET`, `WEBHOOK_SECRET`, `APP_URL`.

## Ishga tushirish

```bash
npm install
npm run dev
```

Joylashdan keyin bir marta: `GET /api/setup?key=CRON_SECRET` — webhook va menyu tugmasi oʻrnatiladi.
Brauzerda kirish uchun @BotFather → /setdomain → sayt domeni.
