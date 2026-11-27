import { getUserId } from "@/lib/auth";
import { forecast, listBooks, type Book } from "@/lib/books";
import { niceDate, shortDate, todayStr } from "@/lib/time";
import { Header } from "@/components/ui";
import Icon from "@/components/Icon";
import { addBook, deleteBook, editBook, setBookStatus, updateBookPage } from "../../actions";

const ST: Record<string, string> = { reading: "Oʻqilmoqda", plan: "Oʻqiyman", done: "Tugatildi", paused: "Toʻxtatilgan" };

export default async function Kitoblar() {
  const uid = await getUserId();
  if (!uid) return null;
  const t = todayStr();
  const books = await listBooks(uid);
  const reading = books.filter((b) => b.status === "reading");
  const plan = books.filter((b) => b.status === "plan" || b.status === "paused");
  const done = books.filter((b) => b.status === "done");
  const year = t.slice(0, 4);
  const doneYear = done.filter((b) => b.finished?.startsWith(year)).length;

  return (
    <main className="wrap">
      <Header title="Kitoblar" sub={`${reading.length} ta oʻqilmoqda · ${year}-yil ${doneYear} ta tugatildi`} back="/" />

      {reading.length === 0 && <div className="glass card empty">Hozir oʻqilayotgan kitob yoʻq. Pastdan qoʻshing.</div>}
      {reading.map((b) => <ReadingCard key={b.id} b={b} t={t} />)}

      {plan.length > 0 && (
        <section className="glass card">
          <h2 className="h2" style={{ marginBottom: 4 }}>📚 Navbatda</h2>
          {plan.map((b) => (
            <div key={b.id} className="item" style={{ alignItems: "center" }}>
              <span style={{ flex: 1 }}><b>{b.title}</b>{b.author ? <span className="small mu"> · {b.author}</span> : null}<span className="small mu"> · {ST[b.status]}{b.current_page ? `, ${b.current_page}-bet` : ""}</span></span>
              <form action={setBookStatus}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="reading" /><button type="submit" className="pill">Boshlash</button></form>
            </div>
          ))}
        </section>
      )}

      {done.length > 0 && (
        <section className="glass card">
          <h2 className="h2" style={{ marginBottom: 4 }}>✅ Oʻqib tugatilganlar ({done.length})</h2>
          {done.map((b) => {
            const d = b.finished ? Math.max(1, Math.round((Date.parse(b.finished) - Date.parse(b.started)) / 864e5) + 1) : null;
            return (
              <div key={b.id} className="item" style={{ alignItems: "center" }}>
                <span style={{ flex: 1 }}><b>{b.title}</b>{b.author ? <span className="small mu"> · {b.author}</span> : null}
                  <span className="small mu" style={{ display: "block" }}>{b.finished ? shortDate(b.finished) : ""}{d ? ` · ${d} kunda` : ""}{b.total_pages ? ` · ${b.total_pages} bet` : ""}</span></span>
                <form action={deleteBook}><input type="hidden" name="id" value={b.id} /><button type="submit" aria-label="Oʻchirish" style={{ opacity: 0.45, padding: 6 }}><Icon name="trash" size={15} /></button></form>
              </div>
            );
          })}
        </section>
      )}

      <details className="white" style={{ borderRadius: 24 }}>
        <summary className="between" style={{ padding: "14px 16px" }}><span style={{ fontSize: 16, fontWeight: 800 }}>＋ Kitob qoʻshish</span></summary>
        <form action={addBook} style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          <input name="title" required placeholder="Kitob nomi" className="field" />
          <input name="author" placeholder="Muallif (ixtiyoriy)" className="field" />
          <input name="total_pages" inputMode="numeric" placeholder="Jami bet soni" className="field" />
          <select name="status" className="field" defaultValue="reading"><option value="reading">Hozir oʻqiyapman</option><option value="plan">Keyin oʻqiyman</option></select>
          <button type="submit" className="btn" style={{ background: "linear-gradient(135deg,#7E22CE,#DB2777)", color: "#fff" }}>Qoʻshish</button>
        </form>
      </details>

      <p className="small mu" style={{ textAlign: "center" }}>Botga ham yozish mumkin: <b>kitob 30</b> (bugun 30 bet oʻqidim) yoki <b>kitob 120-bet</b> (hozir 120-betdaman)</p>
    </main>
  );
}

function ReadingCard({ b, t }: { b: Book; t: string }) {
  const f = forecast(b, t);
  return (
    <section className="glass card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div className="row" style={{ gap: 12, alignItems: "flex-start" }}>
        <span style={{ width: 46, height: 60, borderRadius: 10, background: "#fff", color: "#7E22CE", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Icon name="book" size={24} sw={2.1} /></span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.25 }}>{b.title}</div>
          <div className="small mu">{b.author ?? ""}{b.author ? " · " : ""}{shortDate(b.started)} dan beri</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 24, fontWeight: 800 }}>{f.pct != null ? `${f.pct}%` : `${b.current_page}`}</div>
          <div className="small mu">{f.pct != null ? `${b.current_page}/${b.total_pages} bet` : "bet"}</div>
        </div>
      </div>
      {f.pct != null && <div className="bar" style={{ height: 8 }}><i style={{ width: `${f.pct}%` }} /></div>}

      <div className="grid2" style={{ gap: 8 }}>
        <div className="glass" style={{ borderRadius: 14, padding: "10px 12px" }}>
          <div className="small mu">Tezlik</div>
          <div style={{ fontWeight: 800 }}>{f.pace > 0 ? `${f.pace} bet/kun` : "—"}</div>
        </div>
        <div className="glass" style={{ borderRadius: 14, padding: "10px 12px" }}>
          <div className="small mu">Taxminiy tugash</div>
          <div style={{ fontWeight: 800 }}>{!b.total_pages ? "Bet sonini kiriting" : f.eta ? `${niceDate(f.eta)}` : "Oʻqishni boshlang"}</div>
          {f.days != null && <div className="small mu">{f.days} kun · {f.left} bet qoldi</div>}
        </div>
      </div>

      <div className="row" style={{ gap: 8 }}>
        {[10, 20, 30].map((n) => (
          <form key={n} action={updateBookPage} style={{ flex: 1 }}>
            <input type="hidden" name="id" value={b.id} /><input type="hidden" name="add" value={n} />
            <button type="submit" className="pill" style={{ width: "100%" }}>+{n} bet</button>
          </form>
        ))}
      </div>
      <form action={updateBookPage} className="row" style={{ gap: 8 }}>
        <input type="hidden" name="id" value={b.id} />
        <input name="page" inputMode="numeric" required placeholder={`Hozir nechanchi betdasiz? (${b.current_page})`} className="field" style={{ flex: 1, height: 44 }} />
        <button type="submit" className="pill">OK</button>
      </form>

      <details>
        <summary className="sub" style={{ cursor: "pointer" }}>⚙️ Tahrirlash</summary>
        <form action={editBook} style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
          <input type="hidden" name="id" value={b.id} />
          <input name="title" defaultValue={b.title} className="field" />
          <input name="author" defaultValue={b.author ?? ""} placeholder="Muallif" className="field" />
          <input name="total_pages" inputMode="numeric" defaultValue={b.total_pages ?? ""} placeholder="Jami bet soni" className="field" />
          <button type="submit" className="pill" style={{ alignSelf: "flex-start" }}>Saqlash</button>
        </form>
        <div className="row" style={{ gap: 8, marginTop: 8 }}>
          {(["done", "paused"] as const).map((st) => (
            <form key={st} action={setBookStatus}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value={st} /><button type="submit" className="pill">{st === "done" ? "✅ Tugatdim" : "⏸ Toʻxtatish"}</button></form>
          ))}
          <form action={deleteBook}><input type="hidden" name="id" value={b.id} /><button type="submit" className="pill" style={{ opacity: 0.7 }}>Oʻchirish</button></form>
        </div>
      </details>
    </section>
  );
}
