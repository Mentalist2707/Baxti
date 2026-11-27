import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import kasb from "@/data/kasb-kasalliklari.json";

const SETS: Record<string, { q: string; o: string[]; c: number; u: boolean; w: number | null }[]> = { "kasb-kasalliklari": kasb };

/** Fan savollarini yuklash: /api/admin/seed-exam?key=CRON_SECRET&subject=ID&set=kasb-kasalliklari (bor savollar takrorlanmaydi) */
export async function GET(req: Request) {
  const u = new URL(req.url);
  if (u.searchParams.get("key") !== process.env.CRON_SECRET) return NextResponse.json({ ok: false }, { status: 401 });
  const subject = Number(u.searchParams.get("subject"));
  const set = SETS[u.searchParams.get("set") || ""];
  if (!subject || !set) return NextResponse.json({ ok: false, error: "subject/set" }, { status: 400 });
  const have = new Set((await sql<{ q: string }>`SELECT q FROM exam_questions WHERE subject_id = ${subject}`).map((r) => r.q));
  let added = 0;
  for (let i = 0; i < set.length; i++) {
    const x = set[i];
    if (have.has(x.q)) continue;
    await sql`INSERT INTO exam_questions (subject_id, q, options, correct, uncertain, wrong_opt, position) VALUES (${subject}, ${x.q}, ${x.o}, ${x.c}, ${x.u}, ${x.w}, ${i + 1})`;
    added++;
  }
  return NextResponse.json({ ok: true, added });
}
