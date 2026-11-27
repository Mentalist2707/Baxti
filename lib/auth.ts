import { createHash, createHmac, timingSafeEqual } from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { sql } from "./db";

export const COOKIE = "baxti_s";
const MAX_AGE = 60 * 60 * 24 * 60; // 60 kun

export type TgUser = { id: number; first_name?: string; username?: string };

function safeEq(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Telegram Mini App initData imzosini tekshiradi */
export function verifyInitData(initData: string): TgUser | null {
  const token = process.env.BOT_TOKEN!;
  const p = new URLSearchParams(initData);
  const hash = p.get("hash");
  if (!hash) return null;
  p.delete("hash");
  const dcs = [...p.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const calc = createHmac("sha256", secret).update(dcs).digest("hex");
  if (!safeEq(calc, hash)) return null;
  const authDate = Number(p.get("auth_date") || 0);
  if (Date.now() / 1000 - authDate > 60 * 60 * 24 * 7) return null;
  try {
    return JSON.parse(p.get("user") || "null");
  } catch {
    return null;
  }
}

/** Telegram Login Widget ma'lumotini tekshiradi (brauzerda kirish) */
export function verifyWidget(data: Record<string, string>): TgUser | null {
  const token = process.env.BOT_TOKEN!;
  const { hash, ...rest } = data;
  if (!hash) return null;
  const dcs = Object.keys(rest).sort().map((k) => `${k}=${rest[k]}`).join("\n");
  const secret = createHash("sha256").update(token).digest();
  const calc = createHmac("sha256", secret).update(dcs).digest("hex");
  if (!safeEq(calc, hash)) return null;
  if (Date.now() / 1000 - Number(rest.auth_date || 0) > 60 * 60 * 24) return null;
  return { id: Number(rest.id), first_name: rest.first_name, username: rest.username };
}

function key() {
  return new TextEncoder().encode(process.env.SESSION_SECRET || "dev-secret");
}

export async function upsertUser(u: TgUser) {
  await sql`INSERT INTO users (id, first_name, username) VALUES (${u.id}, ${u.first_name ?? null}, ${u.username ?? null})
    ON CONFLICT (id) DO UPDATE SET first_name = EXCLUDED.first_name, username = EXCLUDED.username`;
}

export async function makeSessionCookie(userId: number) {
  const token = await new SignJWT({ uid: userId }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("60d").sign(key());
  return { name: COOKIE, value: token, httpOnly: true, secure: true, sameSite: "none" as const, path: "/", maxAge: MAX_AGE };
}

/** Joriy foydalanuvchi ID'si yoki null */
export async function getUserId(): Promise<number | null> {
  const c = (await cookies()).get(COOKIE)?.value;
  if (!c) return null;
  try {
    const { payload } = await jwtVerify(c, key());
    return typeof payload.uid === "number" ? payload.uid : null;
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<number> {
  const id = await getUserId();
  if (!id) throw new Error("Kirish talab qilinadi");
  return id;
}
