import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "../components/ui/toaster";
import { Providers } from "./providers";
import { MobileBottomNav } from "../components/MobileBottomNav";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const siteUrl = "https://juntasseguras.patbuilds.dev";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Juntas Seguras",
  title: {
    default: "Juntas Seguras — Transparent Community Savings Pools",
    template: "%s | Juntas Seguras",
  },
  description:
    "Organize rotating savings pools (juntas / tandas / ROSCAs) with mandatory MFA, two-step P2P payment verification, automated reminders, and a shared audit trail.",
  authors: [{ name: "Patrick Gilhooley", url: "https://github.com/pgil256" }],
  creator: "Patrick Gilhooley",
  category: "finance",
  alternates: { canonical: "/" },
  keywords: [
    "savings pool",
    "community savings",
    "tanda",
    "rosca",
    "junta",
    "group savings",
    "peer-to-peer ledger",
  ],
  openGraph: {
    title: "Juntas Seguras — Transparent Community Savings Pools",
    description:
      "Zero-custody coordination for rotating savings pools with mandatory MFA, two-step P2P verification, and shared audit trails.",
    url: siteUrl,
    siteName: "Juntas Seguras",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Juntas Seguras — Transparent Community Savings Pools",
    description:
      "Zero-custody coordination for rotating savings pools with mandatory MFA, two-step P2P verification, and shared audit trails.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${jetbrainsMono.variable} antialiased`}>
        <Providers>
          {children}
          <MobileBottomNav />
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
