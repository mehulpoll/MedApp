import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { SessionProvider } from "@/lib/session";
import "./globals.css";

const font = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-app" });

export const metadata: Metadata = { title: "DTM Console", description: "Admin and research console" };
export const viewport: Viewport = { themeColor: "#0d9488", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable}>
      <body className="font-sans"><SessionProvider>{children}</SessionProvider></body>
    </html>
  );
}
