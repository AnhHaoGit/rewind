import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import { ThemeScript } from "@/components/theme";
import "./globals.css";

/** Stands in for SF Pro Rounded on devices that don't have it. */
const nunito = Nunito({ subsets: ["latin", "vietnamese"], variable: "--font-nunito" });

export const metadata: Metadata = {
  title: { default: "Rewind", template: "%s · Rewind" },
  description: "See where your time really goes.",
  appleWebApp: { capable: true, title: "Rewind", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={nunito.variable} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>{children}</body>
    </html>
  );
}
