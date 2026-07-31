import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin", "latin-ext"] });
export const metadata: Metadata = { title: "HVL Player", description: "Thư viện âm nhạc cá nhân.", applicationName: "HVL Player", appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "HVL Player" }, icons: { icon: "/icon.svg", apple: "/icon.svg" } };
export const viewport: Viewport = { themeColor: "#130609", viewportFit: "cover" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="vi" className={outfit.variable}><body>{children}</body></html>; }
