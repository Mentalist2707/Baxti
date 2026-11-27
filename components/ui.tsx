import Link from "next/link";
import Icon from "./Icon";

export function Header({ title, sub, back, right }: { title: string; sub?: string; back?: string; right?: React.ReactNode }) {
  return (
    <header className="row">
      {back && (
        <Link href={back} aria-label="Orqaga" className="iconbtn glass">
          <Icon name="back" size={20} sw={2.3} />
        </Link>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        {sub && <div className="sub">{sub}</div>}
        <h1 className="h1" style={back ? { fontSize: 26 } : undefined}>{title}</h1>
      </div>
      {right}
    </header>
  );
}

export function Seg({ items, active }: { items: { href: string; label: string; key: string }[]; active: string }) {
  return (
    <div className="seg glass" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((i) => (
        <Link key={i.key} href={i.href} className={i.key === active ? "on" : ""}>
          {i.label}
        </Link>
      ))}
    </div>
  );
}

/** Belgilash tugmasi (forma ichida) */
export function CheckBtn({ on, label }: { on: boolean; label: string }) {
  return (
    <button type="submit" aria-label={label} className={"check" + (on ? " on" : "")}>
      {on && <Icon name="check" size={14} sw={3.2} />}
    </button>
  );
}

export function Chip({ children }: { children: React.ReactNode }) {
  return <span className="chip">{children}</span>;
}

/** Bo'lim maydoni: o'zingiz yozasiz, borlari avtomatik taklif qilinadi */
export function BolimInput({ list, defaultValue, white }: { list: string[]; defaultValue?: string | null; white?: boolean }) {
  return (
    <>
      <input name="bolim" list="bolimlar" defaultValue={defaultValue ?? ""} placeholder="# Boʻlim (ixtiyoriy)" className="field" autoComplete="off" style={white ? undefined : undefined} />
      <datalist id="bolimlar">
        {list.map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>
    </>
  );
}
