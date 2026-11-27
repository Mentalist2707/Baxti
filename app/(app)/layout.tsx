import { getUserId } from "@/lib/auth";
import { botUsername } from "@/lib/telegram";
import AuthGate from "@/components/AuthGate";
import TabBar from "@/components/TabBar";
import TgInit from "@/components/TgInit";
import DailyGate from "@/components/DailyGate";
import ZikrGate from "@/components/ZikrGate";
import { ensureZikr, zikrToday } from "@/lib/zikr";
import { sql } from "@/lib/db";
import { getDaily, distractors } from "@/lib/rus";
import { todayStr } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const uid = await getUserId();
  if (!uid) {
    let name = "";
    try {
      name = await botUsername();
    } catch {}
    return <AuthGate botUsername={name} />;
  }
  const daily = await getDaily(uid, todayStr()).catch(() => null);
  if (daily && !daily.passed && daily.words.length >= 4) {
    const pool = await distractors(uid);
    return (
      <>
        <TgInit />
        <DailyGate words={daily.words} pool={pool} />
      </>
    );
  }
  const zikrGate = await (async () => {
    await ensureZikr(uid);
    const [u] = await sql<{ zikr_daily: number }>`SELECT zikr_daily FROM users WHERE id = ${uid}`;
    const need = u?.zikr_daily ?? 100;
    if (need <= 0) return null;
    const list = await zikrToday(uid, todayStr());
    const total = list.reduce((a, z) => a + z.count, 0);
    return total < need && list.length ? { list, need } : null;
  })().catch(() => null);
  if (zikrGate) {
    return (
      <>
        <TgInit />
        <ZikrGate list={zikrGate.list} need={zikrGate.need} />
      </>
    );
  }
  return (
    <>
      <TgInit />
      {children}
      <TabBar />
    </>
  );
}
