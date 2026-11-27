import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { todayStr } from "@/lib/time";
import { LEARNED_BOX } from "@/lib/words";
import { DAILY_N, ensureBank, stockLeft } from "@/lib/rus";
import { Header } from "@/components/ui";
import RusGames, { type Word } from "@/components/RusGames";

export default async function Rus() {
  const uid = await getUserId();
  if (!uid) return null;
  await ensureBank(uid);
  const t = todayStr();
  const [words, left, daily] = await Promise.all([
    sql<Word>`SELECT id::text, ru, uz, level, box, to_char(next_review,'YYYY-MM-DD') AS next_review FROM words WHERE user_id = ${uid} AND introduced IS NOT NULL ORDER BY introduced DESC, id`,
    stockLeft(uid),
    sql<{ passed: boolean; mistakes: number }>`SELECT passed, mistakes FROM rus_daily WHERE user_id = ${uid} AND day = ${t}`,
  ]);
  const learned = words.filter((w) => w.box >= LEARNED_BOX).length;
  const days = Math.floor(left / DAILY_N);

  return (
    <main className="wrap">
      <Header title="Rus tili" sub={`${words.length} ta soʻz oʻrganilmoqda · ${learned} tasi yodlandi`} back="/" />
      <div className="grid2">
        <div className="glass card">
          <div className="sub">Bugungi {DAILY_N} soʻz</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>{daily[0]?.passed ? "✓ Bajarildi" : "Kutilmoqda"}</div>
          {daily[0]?.passed && <div className="small mu">{daily[0].mistakes ? `${daily[0].mistakes} ta xato bilan` : "xatosiz"}</div>}
        </div>
        <div className="glass card">
          <div className="sub">Zaxirada</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>{left} ta soʻz</div>
          <div className="small mu" style={{ color: days <= 2 ? "#FED7AA" : undefined }}>{days} kunga yetadi</div>
        </div>
      </div>
      <RusGames words={words} today={t} />
    </main>
  );
}
