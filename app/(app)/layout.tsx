import { getUserId } from "@/lib/auth";
import { botUsername } from "@/lib/telegram";
import AuthGate from "@/components/AuthGate";
import TabBar from "@/components/TabBar";
import TgInit from "@/components/TgInit";
import DailyGate from "@/components/DailyGate";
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
  return (
    <>
      <TgInit />
      {children}
      <TabBar />
    </>
  );
}
