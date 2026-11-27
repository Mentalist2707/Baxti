import { getUserId } from "@/lib/auth";
import { botUsername } from "@/lib/telegram";
import AuthGate from "@/components/AuthGate";
import TabBar from "@/components/TabBar";
import TgInit from "@/components/TgInit";
import DailyGate from "@/components/DailyGate";
import ZikrGate from "@/components/ZikrGate";
import { ensureZikr, hourTotal, inWindow, zikrSettings, zikrToday } from "@/lib/zikr";
import { getDaily, distractors } from "@/lib/rus";
import { hm, todayStr } from "@/lib/time";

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
    const st = await zikrSettings(uid);
    const now = hm(new Date());
    if (st.zikr_hourly <= 0 || !inWindow(now, st.zikr_from, st.zikr_to)) return null;
    const already = await hourTotal(uid);
    if (already >= st.zikr_hourly) return null;
    const list = await zikrToday(uid, todayStr());
    return list.length ? { list, need: st.zikr_hourly, already, hourLabel: now.slice(0, 2) + ":00" } : null;
  })().catch(() => null);
  if (zikrGate) {
    return (
      <>
        <TgInit />
        <ZikrGate list={zikrGate.list} need={zikrGate.need} already={zikrGate.already} hourLabel={zikrGate.hourLabel} />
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
