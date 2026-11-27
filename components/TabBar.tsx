"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

const TABS = [
  { href: "/", label: "Bugun", icon: "home" },
  { href: "/vazifalar", label: "Vazifalar", icon: "tasks" },
  null,
  { href: "/osish", label: "Oʻsish", icon: "grow" },
  { href: "/hamyon", label: "Hamyon", icon: "wallet" },
];

export default function TabBar() {
  const path = usePathname();
  const isOn = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  return (
    <nav className="tabbar">
      {TABS.map((t) =>
        t === null ? (
          <Link key="plus" href="/qoshish" className="plus" aria-label="Qoʻshish">
            <Icon name="plus" size={26} sw={2.6} />
          </Link>
        ) : (
          <Link key={t.href} href={t.href} className={isOn(t.href) ? "on" : ""}>
            <Icon name={t.icon} size={22} sw={isOn(t.href) ? 2.3 : 2} />
            {t.label}
          </Link>
        ),
      )}
    </nav>
  );
}
