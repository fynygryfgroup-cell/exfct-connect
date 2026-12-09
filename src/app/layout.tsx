import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { BrandChromeProvider } from "@/components/BrandChromeProvider";
import { SiteShell } from "@/components/SiteShell";
import { loadConnectBrand } from "@/lib/brand-theme";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-montserrat",
  display: "swap",
});



export const runtime = "edge";

/** Brand Center identity for this host: its live storefront, or the feed brand whose connect host it is. */
async function hostBrand() {
  const { chrome, salesUrl, storefront } = await loadConnectBrand(headers().get("host"));
  return { ...chrome, exitHref: salesUrl, open: storefront !== null };
}

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await hostBrand();
  return {
    metadataBase: new URL("https://exfct.com"),
    title: { default: name, template: `%s · ${name}` },
  };
}

export default async function RootLayout(props: { children: ReactNode }): Promise<JSX.Element> {
  const { exitHref, open, ...chrome } = await hostBrand();
  return (
    <html lang="en" className={montserrat.variable}>
      <head>
        <link rel="stylesheet" href="/api/brand-theme" />
      </head>
      <body className="flex min-h-screen w-full flex-col overflow-x-hidden font-sans antialiased">
        <BrandChromeProvider value={chrome}>
          <SiteShell exitHref={exitHref} open={open}>{props.children}</SiteShell>
        </BrandChromeProvider>
      </body>
    </html>
  );
}
