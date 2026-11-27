import Link from "next/link";
import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { addDays, monthName, todayStr } from "@/lib/time";
import { ensureZikr, hourTotal, zikrSettings, zikrToday } from "@/lib/zikr";
import { Header, Seg } from "@/components/ui";
import Icon from "@/components/Icon";
import Tasbeh from "@/components/Tasbeh";
import { addZikr, deleteZikr, savePrayer, saveZikrHourly, updateZikrTarget } from "../../actions";
import { NAMES, REGIONS, prayerTimes } from "@/lib/prayer";
import { hm } from "@/lib/time";

type P = "bugun" | "hafta" | "oy";

export default async function ZikrPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const uid = await getUserId();
  if (!uid) return null;
  await ensureZikr(uid);
  const { p: pp } = await searchParams;
  const p: P = pp === "hafta" || pp === "oy" ? pp : "bugun";
  const t = todayStr();
  const [y, m] = t.split("-").map(Number);
  const from = p === "bugun" ? t : p === "hafta" ? addDays(t, -6) : `${y}-${String(m).padStart(2, "0")}-01`;

  const [list, st, hourN, report, hours, daily] = await Promise.all([
    zikrToday(uid, t),
    zikrSettings(uid),
    hourTotal(uid),
    sql<{ tr: string; ar: string | null; total: number }>`SELECT z.tr, z.ar, COALESCE(SUM(l.count),0)::int AS total FROM zikrs z LEFT JOIN zikr_logs l ON l.zikr_id = z.id AND l.day BETWEEN ${from} AND ${t} WHERE z.user_id = ${uid} GROUP BY z.id ORDER BY total DESC, z.position`,
    sql<{ h: number; total: number }>`SELECT EXTRACT(HOUR FROM (h.hour AT TIME ZONE 'Asia/Tashkent'))::int AS h, SUM(h.count)::int AS total FROM zikr_hour h JOIN zikrs z ON z.id = h.zikr_id WHERE z.user_id = ${uid} AND (h.hour AT TIME ZONE 'Asia/Tashkent')::date = ${t} GROUP BY 1 ORDER BY 1`,
    sql<{ day: string; total: number }>`SELECT to_char(l.day,'YYYY-MM-DD') AS day, SUM(l.count)::int AS total FROM zikr_logs l JOIN zikrs z ON z.id = l.zikr_id WHERE z.user_id = ${uid} AND l.day BETWEEN ${from} AND ${t} GROUP BY l.day ORDER BY l.day`,
  ]);
  const [pr] = await sql<{ prayer_region: string; prayer_on: boolean }>`SELECT prayer_region, prayer_on FROM users WHERE id = ${uid}`;
  const times = await prayerTimes(pr?.prayer_region ?? "Toshkent", t).catch(() => null);
  const nowHm = hm(new Date());
  const grand = report.reduce((a, r) => a + r.total, 0);
  const max = Math.max(1, ...report.map((r) => r.total));
  const hMap = new Map(hours.map((h) => [h.h, h.total]));
  const h0 = Number(st.zikr_from.slice(0, 2)), h1 = Number(st.zikr_to.slice(0, 2));
  const hourRange = Array.from({ length: Math.max(0, h1 - h0) }, (_, i) => h0 + i);
  const okHours = hourRange.filter((h) => (hMap.get(h) ?? 0) >= st.zikr_hourly).length;
  const dMax = Math.max(1, ...daily.map((d) => d.total));
  const periodName = p === "bugun" ? "Bugun" : p === "hafta" ? "Soʻnggi 7 kun" : monthName(m);

  return (
    <main className="wrap">
      <Header title="Zikr" sub={`Shu soatda ${hourN}/${st.zikr_hourly} · bugun jami ${list.reduce((a, z) => a + z.count, 0)}`} />
      <Seg active="zikr" items={[{ key: "odatlar", label: "Odatlar", href: "/osish" }, { key: "maqsadlar", label: "Maqsad", href: "/maqsadlar" }, { key: "kundalik", label: "Kundalik", href: "/kundalik" }, { key: "zikr", label: "Zikr", href: "/zikr" }]} />

      <Tasbeh list={list} />

      <section className="glass card">
        <div className="between" style={{ marginBottom: 12 }}>
          <h2 className="h2">📊 Hisobot</h2>
          <div className="row" style={{ gap: 6 }}>
            {(["bugun", "hafta", "oy"] as P[]).map((k) => (
              <Link key={k} href={`/zikr?p=${k}`} className={"pill" + (p === k ? " on" : "")} style={{ height: 32, padding: "0 11px", fontSize: 13 }}>{k === "bugun" ? "Kun" : k === "hafta" ? "Hafta" : "Oy"}</Link>
            ))}
          </div>
        </div>
        <div className="between" style={{ marginBottom: 8 }}>
          <span className="sub">{periodName}</span>
          <span style={{ fontSize: 22, fontWeight: 800 }}>{grand.toLocaleString("ru-RU")} <span className="sub">marta</span></span>
        </div>
        {report.map((r) => (
          <div key={r.tr} style={{ padding: "8px 0" }}>
            <div className="between" style={{ fontSize: 14, fontWeight: 600 }}>
              <span>{r.tr}</span>
              <span style={{ fontWeight: 800 }}>{r.total.toLocaleString("ru-RU")}</span>
            </div>
            <div className="bar" style={{ marginTop: 5 }}><i style={{ width: `${(r.total / max) * 100}%` }} /></div>
          </div>
        ))}

        {p === "bugun" && hourRange.length > 0 && (
          <>
            <div className="between" style={{ marginTop: 16, marginBottom: 8 }}>
              <span className="sub">Soatlar boʻyicha ({st.zikr_hourly} tadan)</span>
              <span className="sub">{okHours}/{hourRange.length} soat ✓</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(8, hourRange.length)}, minmax(0, 1fr))`, gap: 6 }}>
              {hourRange.map((h) => {
                const v = hMap.get(h) ?? 0;
                const ok = v >= st.zikr_hourly;
                return (
                  <div key={h} style={{ borderRadius: 10, padding: "6px 2px", textAlign: "center", background: ok ? "#fff" : v ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.1)", color: ok ? "#7E22CE" : "#fff" }}>
                    <div style={{ fontSize: 10, fontWeight: 600, opacity: 0.8 }}>{String(h).padStart(2, "0")}</div>
                    <div style={{ fontSize: 13, fontWeight: 800 }}>{v}</div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {p !== "bugun" && daily.length > 0 && (
          <>
            <div className="sub" style={{ marginTop: 16, marginBottom: 8 }}>Kunlar boʻyicha</div>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 80 }}>
              {daily.map((d) => (
                <div key={d.day} title={`${d.day}: ${d.total}`} style={{ flex: 1, height: `${Math.max(4, (d.total / dMax) * 100)}%`, background: "#fff", borderRadius: 4, opacity: 0.85 }} />
              ))}
            </div>
          </>
        )}
      </section>

      <section className="glass card">
        <div className="between" style={{ marginBottom: 10 }}>
          <h2 className="h2">🕌 Namoz vaqtlari</h2>
          <span className="sub">{pr?.prayer_region}</span>
        </div>
        {times ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 6 }}>
            {NAMES.map(([k, n]) => {
              const past = times[k] <= nowHm;
              return (
                <div key={k} style={{ borderRadius: 12, padding: "8px 2px", textAlign: "center", background: past ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.22)" }}>
                  <div style={{ fontSize: 11, fontWeight: 600, opacity: 0.85 }}>{n}</div>
                  <div style={{ fontSize: 15, fontWeight: 800 }}>{times[k]}</div>
                </div>
              );
            })}
          </div>
        ) : <div className="empty">Vaqtlarni yuklab boʻlmadi.</div>}
        <form action={savePrayer} style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
          <select name="region" defaultValue={pr?.prayer_region ?? "Toshkent"} className="field">{REGIONS.map((r) => <option key={r} value={r} style={{ color: "#000" }}>{r}</option>)}</select>
          <label className="row" style={{ gap: 8, fontWeight: 600 }}><input type="checkbox" name="on" defaultChecked={pr?.prayer_on ?? true} style={{ width: 20, height: 20 }} /> Namoz vaqti kirganda botdan eslatma (jumada juma namozi haqida ham)</label>
          <button type="submit" className="btn">Saqlash</button>
        </form>
      </section>

      <details className="glass" style={{ borderRadius: 22 }}>
        <summary className="between" style={{ padding: "14px 16px" }}>
          <span style={{ fontSize: 16, fontWeight: 800 }}>🔒 Soatlik majburiy zikr</span>
          <span className="sub">{st.zikr_hourly} ta · {st.zikr_from}–{st.zikr_to}</span>
        </summary>
        <form action={saveZikrHourly} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          <label className="between" style={{ fontWeight: 600 }}>Har soatda<input name="need" inputMode="numeric" defaultValue={st.zikr_hourly} className="field" style={{ width: 110 }} /></label>
          <label className="between" style={{ fontWeight: 600 }}>Boshlanishi<input type="time" name="from" defaultValue={st.zikr_from} className="field" style={{ width: 140 }} /></label>
          <label className="between" style={{ fontWeight: 600 }}>Tugashi<input type="time" name="to" defaultValue={st.zikr_to} className="field" style={{ width: 140 }} /></label>
          <p className="small mu" style={{ margin: 0 }}>Shu oraliqda har soat boshida bot eslatadi va shu soatdagi zikr aytilmaguncha Baxti ochilmaydi. Kun oxirida bot bugungi hisobotni yuboradi. 0 qilsangiz, majburiylik va eslatmalar oʻchadi.</p>
          <button type="submit" className="btn">Saqlash</button>
        </form>
      </details>

      <details className="glass" style={{ borderRadius: 22 }}>
        <summary className="between" style={{ padding: "14px 16px" }}>
          <span style={{ fontSize: 16, fontWeight: 800 }}>⚙️ Zikrlar va kunlik maqsad</span>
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
