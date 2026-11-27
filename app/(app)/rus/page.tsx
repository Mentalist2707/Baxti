import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { todayStr } from "@/lib/time";
import { BANK, LEARNED_BOX } from "@/lib/words";
import { Header } from "@/components/ui";
import RusGames, { type Word } from "@/components/RusGames";

async function seedLevel(uid: number, level: number) {
  for (const [ru, uz] of BANK[level]) {
    await sql`INSERT INTO words (user_id, ru, uz, level) VALUES (${uid}, ${ru}, ${uz}, ${level}) ON CONFLICT (user_id, ru) DO NOTHING`;
  }
}

export default async function Rus() {
  const uid = await getUserId();
  if (!uid) return null;
  let words = await sql<Word>`SELECT id::text, ru, uz, level, box, to_char(next_review,'YYYY-MM-DD') AS next_review FROM words WHERE user_id = ${uid} ORDER BY level, id`;
  let unlocked: number | null = null;

  const bankWords = words.filter((w) => w.level < 99);
  if (bankWords.length === 0) {
    await seedLevel(uid, 0);
    unlocked = 0;
  } else {
    const maxLevel = Math.max(...bankWords.map((w) => w.level));
    const cur = bankWords.filter((w) => w.level === maxLevel);
    if (maxLevel + 1 < BANK.length && cur.every((w) => w.box >= LEARNED_BOX)) {
      await seedLevel(uid, maxLevel + 1);
      unlocked = maxLevel + 1;
    }
  }
  if (unlocked !== null) {
    words = await sql<Word>`SELECT id::text, ru, uz, level, box, to_char(next_review,'YYYY-MM-DD') AS next_review FROM words WHERE user_id = ${uid} ORDER BY level, id`;
  }
  const t = todayStr();
  const learned = words.filter((w) => w.box >= LEARNED_BOX).length;
  const level = Math.max(0, ...words.filter((w) => w.level < 99).map((w) => w.level)) + 1;

  return (
    <main className="wrap">
      <Header title="Rus tili" sub={`${level}-daraja · ${learned}/${words.length} soʻz yodlandi`} back="/yozuvlar?b=Rus%20tili" />
      {unlocked !== null && unlocked > 0 && (
        <div className="white" style={{ borderRadius: 20, padding: "14px 16px", fontWeight: 700, color: "#4C1D95" }}>
          🎉 Yangi {BANK[unlocked].length} ta soʻz ochildi — {unlocked + 1}-daraja!
        </div>
      )}
      <RusGames words={words} today={t} />
    </main>
  );
}
