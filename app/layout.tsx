import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { cookies } from "next/headers";
import "./globals.css";
import { hourNow } from "@/lib/time";

export const metadata: Metadata = {
  title: "Baxti",
  description: "Vazifalar, eslatmalar, odatlar, maqsadlar va hamyon — bir joyda",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#3b0764",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const mode = (await cookies()).get("baxti_theme")?.value ?? "auto";
  const h = hourNow();
  const dark = mode === "dark" || (mode !== "light" && (h >= 19 || h < 6));
  return (
    <html lang="uz" className={dark ? "dark" : undefined}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" />
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      </head>
      <body>{children}</body>
    </html>
  );
}
