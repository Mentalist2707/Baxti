import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { addDays, todayStr } from "@/lib/time";
import { ensureZikr, zikrToday } from "@/lib/zikr";
import { Header, Seg } from "@/components/ui";
import Icon from "@/components/Icon";
import Tasbeh from "@/components/Tasbeh";
import { addZikr, deleteZikr, saveZikrDaily, saveZikrTimes, updateZikrTarget } from "../../actions";

export default async function ZikrPage() {
  const uid = await getUserId();
  if (!uid) return null;
  await ensureZikr(uid);
  const t = todayStr();
  const [list, [u], week] = await Promise.all([
    zikrToday(uid, t),
    sql<{ zikr_times: string[]; zikr_daily: number }>`SELECT zikr_times, zikr_daily FROM users WHERE id = ${uid}`,
    sql<{ total: number; days: number }>`SELECT COALESCE(SUM(l.count),0)::int AS total, COUNT(DISTINCT l.day)::int AS days FROM zikr_logs l JOIN zikrs z ON z.id = l.zikr_id WHERE z.user_id = ${uid} AND l.day > ${addDays(t, -7)} AND l.count > 0`,
  ]);
  const doneN = list.filter((z) => z.count >= z.target).length;
  const times = u?.zikr_times ?? ["07:00", "13:00", "21:00"];

  return (
    <main className="wrap">
      <Header title="Zikr" sub={`Bugun ${doneN}/${list.length} bajarildi · 7 kunda ${week[0].total} marta`} />
      <Seg active="zikr" items={[{ key: "odatlar", label: "Odatlar", href: "/osish" }, { key: "maqsadlar", label: "Maqsad", href: "/maqsadlar" }, { key: "kundalik", label: "Kundalik", href: "/kundalik" }, { key: "zikr", label: "Zikr", href: "/zikr" }]} />

      <Tasbeh list={list} />

      <details className="glass" style={{ borderRadius: 22 }}>
        <summary className="between" style={{ padding: "14px 16px" }}>
          <span style={{ fontSize: 16, fontWeight: 800 }}>🔒 Majburiy kunlik zikr</span>
          <span className="sub">{u?.zikr_daily ?? 100} marta</span>
        </summary>
        <form action={saveZikrDaily} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          <input name="need" inputMode="numeric" defaultValue={u?.zikr_daily ?? 100} className="field" />
          <p className="small mu" style={{ margin: 0 }}>Har kuni jami shuncha zikr aytilmaguncha Baxti ochilmaydi. 0 qilsangiz, majburiylik oʻchadi.</p>
          <button type="submit" className="btn">Saqlash</button>
        </form>
      </details>

      <details className="glass" style={{ borderRadius: 22 }}>
        <summary className="between" style={{ padding: "14px 16px" }}>
          <span style={{ fontSize: 16, fontWeight: 800 }}>⏰ Eslatma vaqtlari</span>
          <span className="sub">{times.join(" · ")}</span>
        </summary>
        <form action={saveZikrTimes} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          {["Ertalab", "Obedda", "Kechqurun"].map((l, i) => (
            <label key={l} className="between" style={{ fontWeight: 600 }}>
              {l}
              <input type="time" name={`t${i + 1}`} defaultValue={times[i] ?? ""} className="field" style={{ width: 140 }} />
            </label>
          ))}
          <p className="small mu" style={{ margin: 0 }}>Vaqti kelganda bot Telegram'ga xabar yuboradi. Vaqtni boʻsh qoldirsangiz, oʻsha eslatma oʻchadi.</p>
          <button type="submit" className="btn">Saqlash</button>
        </form>
      </details>

      <details className="glass" style={{ borderRadius: 22 }}>
        <summary className="between" style={{ padding: "14px 16px" }}>
          <span style={{ fontSize: 16, fontWeight: 800 }}>⚙️ Zikrlar va maqsadlar</span>
          <Icon name="target" size={18} />
        </summary>
        <div style={{ padding: "0 16px 12px" }}>
          {list.map((z) => (
            <div key={z.id} className="item" style={{ alignItems: "center" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{z.tr}</div>
                {z.uz && <div className="small mu">{z.uz}</div>}
              </div>
              <form action={updateZikrTarget} className="row" style={{ gap: 6 }}>
                <input type="hidden" name="id" value={z.id} />
                <input name="target" inputMode="numeric" defaultValue={z.target} aria-label="Kunlik maqsad" className="field" style={{ width: 70, height: 40, padding: "0 8px", textAlign: "center" }} />
                <button type="submit" aria-label="Saqlash" className="iconbtn" style={{ width: 36, height: 36, borderRadius: 11, background: "rgba(255,255,255,0.18)" }}><Icon name="check" size={16} sw={2.8} /></button>
              </form>
              <form action={deleteZikr}><input type="hidden" name="id" value={z.id} /><button type="submit" aria-label="Oʻchirish" style={{ opacity: 0.45, padding: 4 }}><Icon name="trash" size={15} /></button></form>
            </div>
          ))}
        </div>
      </details>

      <details className="white" style={{ borderRadius: 24 }}>
        <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontSize: 16, fontWeight: 800 }}>＋ Oʻz zikrimni qoʻshish</span></summary>
        <form action={addZikr} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          <input name="tr" required placeholder="Oʻqilishi: masalan, Hasbunallohu va niʼmal vakil" className="field" />
          <input name="ar" placeholder="Arabcha matn (ixtiyoriy)" className="field" dir="rtl" />
          <input name="uz" placeholder="Maʼnosi (ixtiyoriy)" className="field" />
          <input name="target" inputMode="numeric" placeholder="Kunlik soni: 33" className="field" />
          <button type="submit" className="btn" style={{ background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>Qoʻshish</button>
        </form>
      </details>
      <p className="small mu" style={{ textAlign: "center", margin: 0 }}>Zikrlar va sonlarni imom yoki ishonchli ustoz bilan solishtirib oling.</p>
    </main>
  );
}
