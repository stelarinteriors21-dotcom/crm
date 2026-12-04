import type { Metadata, Viewport } from "next";
import { Urbanist, Manjari } from "next/font/google";
import "./globals.css";

const urbanist = Urbanist({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-urbanist",
  display: "swap",
});

const manjari = Manjari({
  subsets: ["malayalam", "latin"],
  weight: ["400", "700"],
  variable: "--font-manjari",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Stelar Interiors CRM",
  description: "Stelar Interiors Pvt. Ltd. — Precision crafted, elegantly efficient.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${urbanist.variable} ${manjari.variable} font-sans antialiased bg-[var(--st-paper)] text-[var(--st-ink)]`}
      >
        {children}
      </body>
    </html>
  );
}
