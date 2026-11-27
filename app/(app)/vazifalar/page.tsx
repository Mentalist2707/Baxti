import Link from "next/link";
import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { addDays, shortDate, todayStr } from "@/lib/time";
import { bolimlar } from "@/lib/queries";
import { Header, Seg, CheckBtn, Chip } from "@/components/ui";
import Icon from "@/components/Icon";
import { addTask, toggleTask, deleteTask } from "../../actions";

type Task = { id: number; title: string; bolim: string | null; day: string; due_time: string | null; done: boolean };

export default async function Vazifalar({ searchParams }: { searchParams: Promise<{ tab?: string; b?: string }> }) {
  const uid = await getUserId();
  if (!uid) return null;
  const { tab = "bugun", b } = await searchParams;
  const t = todayStr();
  const rows =
    tab === "bajarilgan"
      ? await sql<Task>`SELECT id, title, bolim, to_char(due_date,'YYYY-MM-DD') AS day, to_char(due_time,'HH24:MI') AS due_time, done FROM tasks WHERE user_id = ${uid} AND done ORDER BY done_at DESC NULLS LAST LIMIT 60`
      : tab === "kelgusi"
        ? await sql<Task>`SELECT id, title, bolim, to_char(due_date,'YYYY-MM-DD') AS day, to_char(due_time,'HH24:MI') AS due_time, done FROM tasks WHERE user_id = ${uid} AND NOT done AND due_date > ${t} ORDER BY due_date, due_time NULLS LAST`
        : await sql<Task>`SELECT id, title, bolim, to_char(due_date,'YYYY-MM-DD') AS day, to_char(due_time,'HH24:MI') AS due_time, done FROM tasks WHERE user_id = ${uid} AND (due_date = ${t} OR (due_date < ${t} AND NOT done)) ORDER BY done, due_date, due_time NULLS LAST, id`;
  const list = b ? rows.filter((r) => r.bolim === b) : rows;
  const bl = await bolimlar(uid);
  const tags = [...new Set(rows.map((r) => r.bolim).filter(Boolean))] as string[];

  const groups = new Map<string, Task[]>();
  list.forEach((r) => {
    const k = tab === "bugun" ? (r.day < t ? "Kechikkan" : "Bugun") : tab === "kelgusi" ? shortDate(r.day) : "Bajarilgan";
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
  });
  const doneN = list.filter((r) => r.done).length;

  return (
    <main className="wrap">
      <Header title="Vazifalar" sub={tab === "bugun" ? `${doneN}/${list.length} bajarildi` : `${list.length} ta`} right={<Link href="/eslatmalar" aria-label="Eslatmalar" className="iconbtn glass"><Icon name="bell" size={19} sw={2.2} /></Link>} />
      <Seg active={tab} items={[{ key: "bugun", label: "Bugun", href: "/vazifalar" }, { key: "kelgusi", label: "Kelgusi", href: "/vazifalar?tab=kelgusi" }, { key: "bajarilgan", label: "Bajarilgan", href: "/vazifalar?tab=bajarilgan" }]} />

      {tab !== "bajarilgan" && (
        <details className="glass" style={{ borderRadius: 18 }}>
          <summary className="addrow">
            <span style={{ flex: 1, opacity: 0.75, fontSize: 15 }}>Vazifa qoʻshish…</span>
            <span className="btn sm"><Icon name="plus" size={20} sw={2.6} /></span>
          </summary>
          <form action={addTask} style={{ padding: "4px 12px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
            <input name="title" required placeholder="Nima qilish kerak?" className="field" autoFocus />
            <div className="grid2" style={{ gap: 8 }}>
              <input name="due_date" type="date" defaultValue={tab === "kelgusi" ? addDays(t, 1) : t} className="field" />
              <input name="due_time" type="time" className="field" />
            </div>
            <input name="bolim" list="bolimlar" placeholder="# Boʻlim (ixtiyoriy)" className="field" autoComplete="off" />
            <datalist id="bolimlar">{bl.map((x) => <option key={x} value={x} />)}</datalist>
            <button type="submit" className="btn">Qoʻshish</button>
          </form>
        </details>
      )}

      {tags.length > 0 && (
        <div className="chips">
          <Link href={`/vazifalar?tab=${tab}`} className={"pill" + (!b ? " on" : "")}>Hammasi</Link>
          {tags.map((x) => <Link key={x} href={`/vazifalar?tab=${tab}&b=${encodeURIComponent(x)}`} className={"pill" + (b === x ? " on" : "")}>{x}</Link>)}
        </div>
      )}

      {list.length === 0 && <div className="glass card empty">{tab === "bajarilgan" ? "Hali bajarilgan vazifa yoʻq." : "Vazifa yoʻq. Yuqoridan qoʻshing."}</div>}

      {[...groups.entries()].map(([g, items]) => (
        <section key={g} className="glass card" style={{ padding: "4px 16px 6px" }}>
          <div className="between" style={{ padding: "10px 0 2px" }}>
            <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase", color: g === "Kechikkan" ? "#FED7AA" : undefined }}>{g}</span>
            <span className="sub">{items.filter((i) => i.done).length}/{items.length}</span>
          </div>
          {items.map((x) => (
            <div key={x.id} className="item">
              <form action={toggleTask}><input type="hidden" name="id" value={x.id} /><CheckBtn on={x.done} label="Bajarildi" /></form>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className={x.done ? "done-txt" : ""} style={{ fontSize: 15, fontWeight: 600 }}>{x.title}</div>
                {(x.bolim || x.due_time || g === "Kechikkan") && (
                  <div className="row" style={{ gap: 6, marginTop: 6 }}>
                    {x.bolim && <Chip>{x.bolim}</Chip>}
                    {x.due_time && <span className="small mu" style={{ fontWeight: 700 }}>{x.due_time}</span>}
                    {g === "Kechikkan" && <span className="small mu">{shortDate(x.day)}</span>}
                  </div>
                )}
              </div>
              <form action={deleteTask}><input type="hidden" name="id" value={x.id} /><button type="submit" aria-label="Oʻchirish" style={{ opacity: 0.55, padding: 4 }}><Icon name="trash" size={17} /></button></form>
            </div>
          ))}
        </section>
      ))}
    </main>
  );
}
