import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { addDays, dayOf, hm, shortDate, todayStr } from "@/lib/time";
import { bolimlar } from "@/lib/queries";
import { Header, Chip } from "@/components/ui";
import Icon from "@/components/Icon";
import { addReminder, reminderDone, deleteReminder } from "../../actions";

const REP: Record<string, string> = { none: "Bir marta", daily: "Har kuni", weekly: "Har hafta" };

export default async function Eslatmalar() {
  const uid = await getUserId();
  if (!uid) return null;
  const t = todayStr();
  const [rows, bl] = await Promise.all([
    sql<{ id: number; text: string; bolim: string | null; remind_at: string; repeat: string }>`SELECT id, text, bolim, remind_at, repeat FROM reminders WHERE user_id = ${uid} AND active ORDER BY remind_at`,
    bolimlar(uid),
  ]);
  const today = rows.filter((r) => dayOf(r.remind_at) <= t);
  const later = rows.filter((r) => dayOf(r.remind_at) > t);

  const Row = ({ r }: { r: (typeof rows)[number] }) => (
    <div className="glass row" style={{ borderRadius: 20, padding: "12px 14px" }}>
      <div style={{ width: 62, flex: "none" }}>
        <div style={{ fontSize: 20, fontWeight: 800 }}>{hm(r.remind_at)}</div>
        <div className="small mu" style={{ fontWeight: 600 }}>{shortDate(dayOf(r.remind_at))}</div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 700 }}>{r.text}</div>
        <div className="row" style={{ gap: 6, marginTop: 5 }}>
          {r.bolim && <Chip>{r.bolim}</Chip>}
          <span className="small mu">{REP[r.repeat]}</span>
        </div>
      </div>
      <form action={reminderDone}><input type="hidden" name="id" value={r.id} /><button type="submit" aria-label="Bajarildi" className="iconbtn" style={{ width: 40, height: 40, borderRadius: 13, background: "rgba(255,255,255,0.18)" }}><Icon name="check" size={18} sw={2.8} /></button></form>
      <form action={deleteReminder}><input type="hidden" name="id" value={r.id} /><button type="submit" aria-label="Oʻchirish" style={{ opacity: 0.55, padding: 4 }}><Icon name="trash" size={17} /></button></form>
    </div>
  );

  return (
    <main className="wrap">
      <Header title="Eslatmalar" sub={`${rows.length} ta faol · vaqti kelganda botga keladi`} back="/vazifalar" />

      <details className="white" style={{ borderRadius: 24 }} open={rows.length === 0}>
        <summary className="between" style={{ padding: "14px 16px" }}>
          <span style={{ fontSize: 17, fontWeight: 800 }}>＋ Yangi eslatma</span>
          <Icon name="bell" size={20} />
        </summary>
        <form action={addReminder} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
          <input name="text" required placeholder="Nimani eslatay?" className="field" />
          <input name="bolim" list="bolimlar" placeholder="# Boʻlim (ixtiyoriy)" className="field" autoComplete="off" />
          <datalist id="bolimlar">{bl.map((x) => <option key={x} value={x} />)}</datalist>
          <div className="grid2" style={{ gap: 8 }}>
            <input name="day" type="date" defaultValue={t} min={t} className="field" />
            <input name="time" type="time" defaultValue="09:00" className="field" />
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink-mu)" }}>Yoki tez tanlash</div>
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            {[["1h", "1 soatdan keyin"], ["evening", "Bugun 20:00"], ["morning", "Ertaga 09:00"]].map(([v, l]) => (
              <label key={v} style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 38, padding: "0 12px", borderRadius: 19, background: "#F5F0FB", color: "#4C1D95", fontSize: 13, fontWeight: 700 }}>
                <input type="radio" name="quick" value={v} /> {l}
              </label>
            ))}
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink-mu)" }}>Takrorlash</div>
          <select name="repeat" className="field" defaultValue="none">
            <option value="none">Bir marta</option>
            <option value="daily">Har kuni</option>
            <option value="weekly">Har hafta</option>
          </select>
          <button type="submit" className="btn" style={{ background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>Saqlash</button>
        </form>
      </details>

      {today.length > 0 && <div className="sub" style={{ textTransform: "uppercase", letterSpacing: 0.6, marginBottom: -6 }}>Bugun</div>}
      {today.map((r) => <Row key={r.id} r={r} />)}
      {later.length > 0 && <div className="sub" style={{ textTransform: "uppercase", letterSpacing: 0.6, marginBottom: -6 }}>Keyingi</div>}
      {later.map((r) => <Row key={r.id} r={r} />)}
      {rows.length === 0 && <div className="glass card empty">Faol eslatma yoʻq. Yuqorida yangisini qoʻshing — vaqti kelganda Telegram'ga xabar keladi.</div>}
      <p className="small mu" style={{ textAlign: "center", margin: 0 }}>Eslatmalar Toshkent vaqti boʻyicha. Ertaga: {shortDate(addDays(t, 1))}.</p>
    </main>
  );
}
