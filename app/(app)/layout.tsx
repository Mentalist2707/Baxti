import { getUserId } from "@/lib/auth";
import { botUsername } from "@/lib/telegram";
import AuthGate from "@/components/AuthGate";
import TabBar from "@/components/TabBar";
import TgInit from "@/components/TgInit";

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
  return (
    <>
      <TgInit />
      {children}
      <TabBar />
    </>
  );
}
