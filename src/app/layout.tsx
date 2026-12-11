import type { Metadata } from "next";
import {
  Bricolage_Grotesque,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
} from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const ibmSans = IBM_Plex_Sans({
  variable: "--font-ibm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const ibmMono = IBM_Plex_Mono({
  variable: "--font-ibm-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "GBP Signal — Local SEO & Google Business Profile Agent Studio",
  description:
    "Audit Google Business Profiles, uncover missing local SEO signals, apply AI-crafted fixes, manage review replies, and export client reports.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${ibmSans.variable} ${ibmMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-paper text-ink selection:bg-[var(--signal-soft)] selection:text-ink">
        {children}
      </body>
    </html>
  );
}
