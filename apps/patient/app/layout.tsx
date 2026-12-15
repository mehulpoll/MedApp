import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { SessionProvider } from "@/lib/session";
import "./globals.css";

const font = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-app" });

export const metadata: Metadata = {
  title: "DTM",
  description: "Your health records, safe in one place",
  appleWebApp: { capable: true, title: "DTM", statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: "#f5f7fa", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable}>
      <body className="font-sans">
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
