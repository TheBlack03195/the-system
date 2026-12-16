import "./globals.css";
import type { Metadata, Viewport } from "next";
import PWA from "@/components/PWA";
export const metadata: Metadata = { title: "THE SYSTEM", manifest: "/manifest.json", appleWebApp: { capable: true, title: "THE SYSTEM" } };
export const viewport: Viewport = { themeColor: "#050811", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}<PWA /></body></html>;
}
