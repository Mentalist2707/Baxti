import Link from "next/link";
import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { relTime } from "@/lib/time";
import { Header, Chip } from "@/components/ui";
import Icon from "@/components/Icon";

type Note = { id: number; title: string; body: string; bolim: string | null; pinned: boolean; updated_at: string };

export default async function Yozuvlar({ searchParams }: { searchParams: Promise<{ q?: string; b?: string }> }) {
  const uid = await getUserId();
  if (!uid) return null;
  const { q = "", b } = await searchParams;
  const like = `%${q}%`;
  const [rusDue] = await sql<{ n: number; total: number }>`SELECT COUNT(*) FILTER (WHERE next_review <= CURRENT_DATE)::int AS n, COUNT(*)::int AS total FROM words WHERE user_id = ${uid}`;
  const [notes, tags, found] = await Promise.all([
    sql<Note>`SELECT id, title, body, bolim, pinned, updated_at FROM notes WHERE user_id = ${uid}
      AND (${q} = '' OR title ILIKE ${like} OR body ILIKE ${like} OR bolim ILIKE ${like})
      AND (${b ?? null}::text IS NULL OR bolim = ${b ?? null})
      ORDER BY pinned DESC, updated_at DESC LIMIT 100`,
    sql<{ bolim: string; n: number }>`SELECT bolim, COUNT(*)::int AS n FROM notes WHERE user_id = ${uid} AND bolim IS NOT NULL GROUP BY bolim ORDER BY n DESC`,
    q
      ? sql<{ kind: string; id: number; title: string }>`
        SELECT 'vazifa' AS kind, id, title FROM tasks WHERE user_id = ${uid} AND title ILIKE ${like}
        UNION ALL SELECT 'eslatma', id, text FROM reminders WHERE user_id = ${uid} AND active AND text ILIKE ${like} LIMIT 20`
      : Promise.resolve([]),
  ]);

  return (
    <main className="wrap">
      <Header title="Yozuvlar" sub={`${notes.length} ta yozuv · ${tags.length} ta boʻlim`} back="/" right={<Link href="/yozuvlar/yangi" aria-label="Yangi yozuv" className="iconbtn" style={{ background: "#fff", color: "#9D174D" }}><Icon name="plus" size={20} sw={2.6} /></Link>} />
      <form className="glass row" style={{ height: 50, borderRadius: 17, padding: "0 14px", gap: 10 }}>
        <Icon name="search" size={18} sw={2.2} />
        <input name="q" defaultValue={q} placeholder="Hamma joydan qidirish" style={{ flex: 1, border: 0, outline: "none", background: "none", fontSize: 15 }} />
        {b && <input type="hidden" name="b" value={b} />}
      </form>
      {tags.length > 0 && (
        <div className="chips">
          <Link href="/yozuvlar" className={"pill" + (!b ? " on" : "")}>Hammasi</Link>
          {tags.map((t) => <Link key={t.bolim} href={`/yozuvlar?b=${encodeURIComponent(t.bolim)}`} className={"pill" + (b === t.bolim ? " on" : "")}>{t.bolim} · {t.n}</Link>)}
        </div>
      )}
      {!q && (!b || /rus/i.test(b)) && (
        <Link href="/rus" className="white row" style={{ borderRadius: 22, padding: "14px 16px", gap: 14 }}>
          <span style={{ width: 46, height: 46, borderRadius: 15, background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Icon name="lang" size={24} sw={2.1} /></span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#4C1D95" }}>Rus tili — soʻz oʻyinlari</div>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--ink-mu)" }}>{rusDue.total ? (rusDue.n ? `${rusDue.n} ta soʻzni takrorlash vaqti keldi` : `${rusDue.total} ta soʻz · bugun takrorlandi`) : "10 ta eng kerakli soʻzdan boshlang"}</div>
          </div>
          <span style={{ color: "#7E22CE", fontWeight: 800 }}>→</span>
        </Link>
      )}
      {tags.length === 0 && <div className="small mu" style={{ margin: "-6px 4px 0" }}>Boʻlimlar siz yozganingizdan oʻzi paydo boʻladi.</div>}

      {found.length > 0 && (
        <section className="glass card" style={{ padding: "8px 16px" }}>
          {found.map((f) => (
            <Link key={f.kind + f.id} href={f.kind === "vazifa" ? "/vazifalar" : "/eslatmalar"} className="item" style={{ alignItems: "center" }}>
              <Icon name={f.kind === "vazifa" ? "tasks" : "bell"} size={18} /><span style={{ flex: 1 }}>{f.title}</span><span className="chip">{f.kind}</span>
            </Link>
          ))}
        </section>
      )}

      {notes.length === 0 && <div className="glass card empty">{q ? "Hech narsa topilmadi." : "Hali yozuv yoʻq. Tepadagi ＋ bilan qoʻshing."}</div>}
      {notes.map((n) => (
        <Link key={n.id} href={`/yozuvlar/${n.id}`} className="glass" style={{ display: "block", borderRadius: 22, padding: "15px 16px" }}>
          <div className="row" style={{ gap: 8 }}>
            {n.pinned && <Icon name="pin" size={15} sw={2.3} />}
            <span style={{ flex: 1, fontSize: 16, fontWeight: 700 }}>{n.title || n.body.split("\n")[0].slice(0, 60) || "Nomsiz"}</span>
            <span className="small mu">{relTime(n.updated_at)}</span>
          </div>
          {n.body && n.title && <div style={{ fontSize: 14, color: "rgba(255,255,255,0.88)", marginTop: 5, lineHeight: 1.45, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{n.body}</div>}
          {n.bolim && <div style={{ marginTop: 8 }}><Chip>{n.bolim}</Chip></div>}
        </Link>
      ))}
    </main>
  );
}
