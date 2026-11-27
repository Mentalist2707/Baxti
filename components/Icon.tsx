const P: Record<string, string> = {
  home: "M4 11l8-7 8 7v9H4z",
  tasks: "M10 6h10M10 12h10M10 18h10M4 6l1.2 1.2L7.5 5M4 12l1.2 1.2L7.5 11M4 18l1.2 1.2L7.5 17",
  grow: "M12 21v-9M12 12c0-4 3-7 8-7 0 5-3 7-8 7zM12 15c0-3-2-5-6-5 0 4 2 5 6 5",
  wallet: "M3 8a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2zM16 13h2M3 10h18",
  bell: "M6 16V11a6 6 0 0112 0v5l1.5 2h-15zM10 20a2 2 0 004 0",
  plus: "M12 5v14M5 12h14",
  check: "M5 12l5 5 9-10",
  flame: "M12 3c.5 3.5 5 5 5 10a5 5 0 01-10 0c0-2.5 1.5-3.5 2-6 1 1 2 2 2.5 3.5C12 8 12 5.5 12 3z",
  search: "M4 11a7 7 0 1014 0 7 7 0 10-14 0M20 20l-3.5-3.5",
  back: "M15 5l-7 7 7 7",
  note: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5",
  target: "M3 12a9 9 0 1018 0 9 9 0 10-18 0M7 12a5 5 0 1010 0 5 5 0 10-10 0M11 12a1 1 0 102 0 1 1 0 10-2 0",
  book: "M4 19V5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 002 2h13",
  dumbbell: "M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12",
  moon: "M20 14.5A8 8 0 119.5 4a6.5 6.5 0 0010.5 10.5z",
  drop: "M12 3c3 4 6 7 6 11a6 6 0 01-12 0c0-4 3-7 6-11z",
  lang: "M4 5h8M8 3v2M5 11c2-1 5-4 6-6M7 8c1 2 3 3 5 3M13 21l4-10 4 10M14.5 17h5",
  journal: "M5 4h12a2 2 0 012 2v14H7a2 2 0 01-2-2zM9 8h6M9 12h6M5 18a2 2 0 012-2h12",
  clock: "M3 12a9 9 0 1018 0 9 9 0 10-18 0M12 7v5l3 2",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
  heart: "M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z",
  pin: "M9 4h6l-1 6 4 3H6l4-3zM12 13v7",
  arrowup: "M12 19V5M5 12l7-7 7 7",
  arrowdown: "M12 5v14M5 12l7 7 7-7",
  hash: "M4 9h16M4 15h16M10 3L8 21M16 3l-2 18",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
};

export const HABIT_ICONS = ["star", "moon", "dumbbell", "book", "lang", "drop", "heart", "flame", "target", "clock"];

export default function Icon({ name, size = 20, sw = 2 }: { name: string; size?: number; sw?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name] || P.star} />
    </svg>
  );
}

const FACES = ["M8 16c1.5-2 6.5-2 8 0", "M8 15.5c1.5-1 6.5-1 8 0", "M8 15h8", "M8 14c1.5 1.5 6.5 1.5 8 0", "M7.5 13.5c1.5 3 7.5 3 9 0"];
export const MOODS = ["Ogʻir", "Yomon", "Oʻrtacha", "Yaxshi", "Zoʻr"];
export function Face({ level, size = 28 }: { level: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M9 9.5v.5M15 9.5v.5" />
      <path d={FACES[level - 1]} />
    </svg>
  );
}
