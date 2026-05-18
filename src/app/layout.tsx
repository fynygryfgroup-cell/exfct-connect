import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter, Montserrat } from "next/font/google";
import type { ReactNode } from "react";
import { SiteShell } from "@/components/SiteShell";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-montserrat",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://rtfct.net"),
  title: {
    default: "RTFCT",
    template: "%s · RTFCT",
  },
};

export default function RootLayout(props: { children: ReactNode }): JSX.Element {
  return (
    <html lang="en" className={`${montserrat.variable} ${inter.variable} ${plexMono.variable}`}>
      <body className="flex min-h-screen w-full flex-col overflow-x-hidden font-sans antialiased">
        <SiteShell>{props.children}</SiteShell>
      </body>
    </html>
  );
}
