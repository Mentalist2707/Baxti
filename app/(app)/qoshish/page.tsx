import Link from "next/link";
import { getUserId } from "@/lib/auth";
import { bolimlar } from "@/lib/queries";
import { todayStr } from "@/lib/time";
import Icon from "@/components/Icon";
import { quickAdd } from "../../actions";

const TYPES = [
  { k: "vazifa", l: "Vazifa", i: "tasks", ph: "Nima qilish kerak?" },
  { k: "eslatma", l: "Eslatma", i: "bell", ph: "Nimani eslatay?" },
  { k: "yozuv", l: "Yozuv", i: "note", ph: "Sarlavha yoki fikr" },
  { k: "xarajat", l: "Xarajat", i: "wallet", ph: "Nimaga? (masalan: Tushlik)" },
  { k: "odat", l: "Odat", i: "flame", ph: "Masalan: Sport, Kitob" },
  { k: "kundalik", l: "Kundalik", i: "journal", ph: "" },
];

export default async function Qoshish({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const uid = await getUserId();
  if (!uid) return null;
  const { type = "vazifa" } = await searchParams;
  const cur = TYPES.find((x) => x.k === type) ?? TYPES[0];
  const bl = await bolimlar(uid);
  const t = todayStr();

  return (
    <main className="wrap">
      <div className="white" style={{ borderRadius: 30, padding: "18px 18px 22px", display: "flex", flexDirection: "column", gap: 14, marginTop: 8 }}>
        <div className="between">
          <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800 }}>Nima qoʻshamiz?</h2>
          <Link href="/" aria-label="Yopish" style={{ fontSize: 26, lineHeight: 1, color: "var(--ink-mu)", padding: 6 }}>×</Link>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
          {TYPES.map((x) => (
            <Link key={x.k} href={x.k === "kundalik" ? "/kundalik" : `/qoshish?type=${x.k}`} style={{ height: 78, borderRadius: 20, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 7, fontSize: 13, fontWeight: x.k === cur.k ? 800 : 700, background: x.k === cur.k ? "linear-gradient(135deg,#7E22CE,#DB2777)" : "#F5F0FB", color: x.k === cur.k ? "#fff" : "#4C1D95" }}>
              <Icon name={x.i} size={22} sw={2.1} />{x.l}
            </Link>
          ))}
        </div>

        <form action={quickAdd} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <input type="hidden" name="type" value={cur.k} />
          <input name="text" required placeholder={cur.ph} className="field" autoFocus style={{ height: 56, fontWeight: 600 }} />

          {cur.k === "xarajat" && (
            <>
              <input name="amount" required inputMode="numeric" placeholder="Summa, soʻm" className="field" />
              <div className="grid2" style={{ gap: 8 }}>
                <label className="row" style={{ gap: 6, height: 44, borderRadius: 14, background: "#FDF2F8", padding: "0 12px", fontWeight: 700, color: "#9D174D" }}><input type="radio" name="kind" value="out" defaultChecked /> Chiqim</label>
                <label className="row" style={{ gap: 6, height: 44, borderRadius: 14, background: "#ECFDF5", padding: "0 12px", fontWeight: 700, color: "#065F46" }}><input type="radio" name="kind" value="in" /> Kirim</label>
              </div>
            </>
          )}

          {cur.k === "yozuv" && <textarea name="body" rows={4} placeholder="Matn (ixtiyoriy)" className="field" />}
          {cur.k === "odat" && <input name="target" placeholder="Maqsad (ixtiyoriy): 30 daqiqa…" className="field" />}

          {cur.k !== "odat" && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink-mu)", margin: "0 2px 6px" }}>Boʻlim (ixtiyoriy) — oʻzingiz yozasiz</div>
              <input name="bolim" list="bolimlar" placeholder="# masalan: Oʻqish" className="field" autoComplete="off" />
              <datalist id="bolimlar">{bl.map((x) => <option key={x} value={x} />)}</datalist>
            </div>
          )}

          {(cur.k === "vazifa" || cur.k === "eslatma") && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink-mu)", margin: "0 2px 6px" }}>Qachon</div>
              <div className="grid2" style={{ gap: 8 }}>
                <input name="day" type="date" defaultValue={t} className="field" />
                <input name={cur.k === "eslatma" ? "time" : "due_time"} type="time" defaultValue={cur.k === "eslatma" ? "09:00" : undefined} className="field" />
              </div>
              {cur.k === "eslatma" && (
                <select name="repeat" className="field" defaultValue="none" style={{ marginTop: 8 }}>
                  <option value="none">Bir marta</option><option value="daily">Har kuni</option><option value="weekly">Har hafta</option>
                </select>
              )}
            </div>
          )}

          <button type="submit" className="btn" style={{ background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>Qoʻshish</button>
        </form>
      </div>
    </main>
  );
}
