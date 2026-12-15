import type { Metadata, Viewport } from "next";
import { Roboto } from "next/font/google";
import "./globals.css";

const font = Roboto({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-app" });

export const metadata: Metadata = { title: "MedTag", description: "Tap a patient's tag. See what matters." };
export const viewport: Viewport = { themeColor: "#0e7c78", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable} data-theme="doctor">
      <body className="font-sans">{children}</body>
    </html>
  );
}
