import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { bolimlar } from "@/lib/queries";
import { Header } from "@/components/ui";
import Icon from "@/components/Icon";
import { saveNote, deleteNote } from "../../../actions";

export default async function Yozuv({ params }: { params: Promise<{ id: string }> }) {
  const uid = await getUserId();
  if (!uid) return null;
  const { id } = await params;
  const isNew = id === "yangi";
  let note = { id: 0, title: "", body: "", bolim: null as string | null, pinned: false };
  if (!isNew) {
    const r = await sql<typeof note>`SELECT id, title, body, bolim, pinned FROM notes WHERE id = ${Number(id) || 0} AND user_id = ${uid}`;
    if (!r[0]) notFound();
    note = r[0];
  }
  const bl = await bolimlar(uid);
  return (
    <main className="wrap">
      <Header title={isNew ? "Yangi yozuv" : "Yozuv"} back="/yozuvlar" />
      <form action={saveNote} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <input type="hidden" name="id" value={note.id} />
        <div className="glass card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input name="title" defaultValue={note.title} placeholder="Sarlavha" autoFocus={isNew} style={{ border: 0, outline: "none", background: "none", fontSize: 22, fontWeight: 800 }} />
          <textarea name="body" defaultValue={note.body} rows={12} placeholder="Yozishni boshlang…" style={{ border: 0, outline: "none", background: "none", resize: "vertical", fontSize: 16, lineHeight: 1.6 }} />
        </div>
        <input name="bolim" list="bolimlar" defaultValue={note.bolim ?? ""} placeholder="# Boʻlim — oʻzingiz yozasiz (ixtiyoriy)" className="field" autoComplete="off" />
        <datalist id="bolimlar">{bl.map((x) => <option key={x} value={x} />)}</datalist>
        <label className="row glass" style={{ borderRadius: 16, padding: "12px 14px", gap: 10, fontWeight: 600 }}>
          <input type="checkbox" name="pinned" defaultChecked={note.pinned} style={{ width: 20, height: 20 }} /> <Icon name="pin" size={18} /> Muhim — tepada tursin
        </label>
        <button type="submit" className="btn">Saqlash</button>
      </form>
      {!isNew && (
        <form action={deleteNote}>
          <input type="hidden" name="id" value={note.id} />
          <button type="submit" className="row sub" style={{ gap: 6, margin: "0 auto" }}><Icon name="trash" size={16} /> Yozuvni oʻchirish</button>
        </form>
      )}
    </main>
  );
}
